param(
    [string]$SdkPath = "$env:LOCALAPPDATA\AndroidSdk",
    [string]$KeystorePath = "$env:LOCALAPPDATA\AutoLinkPro-release.jks"
)

$ErrorActionPreference = 'Stop'
$root = Split-Path $PSScriptRoot -Parent
$mobile = Join-Path $root 'mobile'
$public = Join-Path $root 'frontend\public'
$alias = 'autolink-release'
$resource = 'AutoLinkPro.AndroidReleaseSigning'
$vaultType = [Windows.Security.Credentials.PasswordVault, Windows.Security.Credentials, ContentType = WindowsRuntime]
$vault = New-Object $vaultType.FullName

if (!(Test-Path $KeystorePath)) {
    $bytes = New-Object byte[] 48
    $rng = [Security.Cryptography.RandomNumberGenerator]::Create()
    $rng.GetBytes($bytes)
    $rng.Dispose()
    $env:AUTOLINK_SIGNING_PASSWORD = [Convert]::ToBase64String($bytes)
    $credential = New-Object Windows.Security.Credentials.PasswordCredential($resource, $alias, $env:AUTOLINK_SIGNING_PASSWORD)
    $vault.Add($credential)
    & (Join-Path $env:JAVA_HOME 'bin\keytool.exe') -genkeypair -keystore $KeystorePath -storetype PKCS12 -alias $alias -keyalg RSA -keysize 3072 -validity 10000 -dname 'CN=AutoLink Pro, O=AutoLink Pro' -storepass:env AUTOLINK_SIGNING_PASSWORD -keypass:env AUTOLINK_SIGNING_PASSWORD
    if ($LASTEXITCODE -ne 0) { throw 'Impossible de créer la clé de signature.' }
}

try {
    $credential = $vault.Retrieve($resource, $alias)
    $credential.RetrievePassword()
    $env:AUTOLINK_SIGNING_PASSWORD = $credential.Password
    $env:ANDROID_HOME = $SdkPath
    $env:ANDROID_SDK_ROOT = $SdkPath
    $env:CI = '1'
    Push-Location $mobile
    try {
        & node (Join-Path $mobile 'node_modules\expo\bin\cli') prebuild --platform android --no-install
        if ($LASTEXITCODE -ne 0) { throw 'Échec de la génération du projet Android.' }
        Push-Location 'android'
        try {
            & .\gradlew.bat :app:assembleRelease --no-daemon --max-workers=2 '-PreactNativeArchitectures=arm64-v8a,armeabi-v7a'
            if ($LASTEXITCODE -ne 0) { throw 'Échec de la compilation Android.' }
        } finally { Pop-Location }
    } finally { Pop-Location }

    $signer = Join-Path $SdkPath 'build-tools\34.0.0\apksigner.bat'
    $artifact = Join-Path $mobile 'android\app\build\outputs\apk\release\app-release.apk'
    $output = Join-Path $public 'autolink-pro.apk'
    & $signer sign --ks $KeystorePath --ks-key-alias $alias --ks-pass env:AUTOLINK_SIGNING_PASSWORD --key-pass env:AUTOLINK_SIGNING_PASSWORD --out $output $artifact
    if ($LASTEXITCODE -ne 0) { throw 'Échec de la signature Android.' }
    & $signer verify --verbose --print-certs $output
    if ($LASTEXITCODE -ne 0) { throw 'La signature Android est invalide.' }
    $legacyDownloads = Join-Path $public 'downloads'
    if (Test-Path $legacyDownloads) { Copy-Item $output (Join-Path $legacyDownloads 'autolink-pro.apk') -Force }
    $app = (Get-Content (Join-Path $mobile 'app.json') -Raw | ConvertFrom-Json).expo
    $info = Get-Item $output
    [ordered]@{
        version = $app.version
        versionCode = $app.android.versionCode
        file = 'autolink-pro.apk'
        sha256 = (Get-FileHash $output -Algorithm SHA256).Hash.ToLowerInvariant()
        bytes = $info.Length
    } | ConvertTo-Json | Set-Content (Join-Path $public 'mobile-release.json') -Encoding UTF8
    Write-Output "APK signé : $output"
    Write-Output "Clé privée hors dépôt : $KeystorePath ; mot de passe conservé dans le coffre Windows ($resource)."
} finally {
    Remove-Item Env:AUTOLINK_SIGNING_PASSWORD -ErrorAction SilentlyContinue
}
