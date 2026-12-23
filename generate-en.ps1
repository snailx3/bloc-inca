# generate-en.ps1
# Run from the repo root to regenerate public/<page>/en/index.html from the FR source public/<page>/index.html.
# Usage: .\generate-en.ps1                 (bloc-inca-test)
#        .\generate-en.ps1 -Page bloc-inca
param([string]$Page = "bloc-inca-test")

$srcPath = "public\$Page\index.html"
$dstPath = "public\$Page\en\index.html"

$content = [System.IO.File]::ReadAllText($srcPath, [System.Text.Encoding]::UTF8)

# 1. html lang
$content = $content.Replace('<html lang="fr">', '<html lang="en">')

# 2. Replace SEO block between markers
$startMarker = "<!-- SEO-LANG-START -->"
$endMarker   = "<!-- SEO-LANG-END -->"
$startIdx = $content.IndexOf($startMarker)
$endIdx   = $content.IndexOf($endMarker)
if ($startIdx -lt 0 -or $endIdx -lt 0) {
    Write-Error "SEO markers not found in source file."
    exit 1
}
$endIdxFull = $endIdx + $endMarker.Length

$enBlock = @"
<!-- SEO-LANG-START -->
<title>Bloc Inca - Level Generator</title>
<meta name="description" content="Build and play 3D color block puzzles with up to 16 blocks. Multiple difficulty levels, from easy to lab. Free, no account needed.">
<meta name="author" content="ledoudi">
<meta name="robots" content="index, follow">
<link rel="canonical" href="https://ledoudi.com/$Page/en/">
<link rel="alternate" hreflang="fr" href="https://ledoudi.com/$Page/">
<link rel="alternate" hreflang="en" href="https://ledoudi.com/$Page/en/">
<link rel="alternate" hreflang="x-default" href="https://ledoudi.com/$Page/">
<meta property="og:type" content="website">
<meta property="og:url" content="https://ledoudi.com/$Page/en/">
<meta property="og:title" content="Bloc Inca - Level Generator">
<meta property="og:description" content="Build and play 3D color block puzzles with up to 16 blocks. Multiple difficulty levels, from easy to lab.">
<meta property="og:site_name" content="ledoudi">
<meta name="twitter:card" content="summary">
<meta name="twitter:title" content="Bloc Inca - Level Generator">
<meta name="twitter:description" content="Build and play 3D color block puzzles with up to 16 blocks. Multiple difficulty levels, from easy to lab.">
<!-- SEO-LANG-END -->
"@

$content = $content.Substring(0, $startIdx) + $enBlock + $content.Substring($endIdxFull)

# 3. EN button: redirect -> setLang (on EN page the button stays in-page)
$content = $content.Replace("onclick=""window.location.href='/$Page/en/'""", "onclick=""setLang('en')""")

# 4. FR button: setLang -> redirect (on EN page FR button goes back to FR URL)
$content = $content.Replace("onclick=""setLang('fr')""", "onclick=""window.location.href='/$Page/'""")

# 5. Default language
$content = $content.Replace("let lang='fr';", "let lang='en';")

# Write output (UTF-8 without BOM)
$enDir = Split-Path $dstPath
if (-not (Test-Path $enDir)) { New-Item -ItemType Directory -Path $enDir | Out-Null }
[System.IO.File]::WriteAllText((Resolve-Path ".").Path + "\" + $dstPath, $content, (New-Object System.Text.UTF8Encoding $false))

Write-Host "Generated $dstPath"
