$ErrorActionPreference = 'Stop'
New-Item -ItemType Directory -Force -Path public\images,public\fonts | Out-Null
$base = 'https://www.bistroleburger.ro/wp-content/'
$assets = @{
  'gourmet.jpg' = 'uploads/2020/12/16-gourmet-burger.jpg'
  'american.jpg' = 'uploads/2020/12/16-American-Burger.jpg'
  'pizza.jpg' = 'uploads/2020/12/16-gyros-pizza.jpg'
  'pasta.jpg' = 'uploads/2020/12/16-Pasta-carbonara.jpg'
  'interior.jpg' = 'themes/bistroleburger/images/bistro-leburger-interior-1.jpg'
  'ambience.jpg' = 'themes/bistroleburger/images/ambianta-placuta-bistro-leburger.jpg'
}
foreach ($asset in $assets.GetEnumerator()) {
  Invoke-WebRequest -Uri ($base + $asset.Value) -OutFile ('public/images/' + $asset.Key) -UseBasicParsing
}
$fonts = @{
  'dm-serif.ttf' = 'https://raw.githubusercontent.com/google/fonts/main/ofl/dmserifdisplay/DMSerifDisplay-Regular.ttf'
  'dm-serif-italic.ttf' = 'https://raw.githubusercontent.com/google/fonts/main/ofl/dmserifdisplay/DMSerifDisplay-Italic.ttf'
  'dm-sans.ttf' = 'https://raw.githubusercontent.com/google/fonts/main/ofl/dmsans/DMSans%5Bopsz,wght%5D.ttf'
}
foreach ($font in $fonts.GetEnumerator()) {
  Invoke-WebRequest -Uri $font.Value -OutFile ('public/fonts/' + $font.Key) -UseBasicParsing
}
Write-Output 'Downloaded original restaurant photographs and local font files.'
