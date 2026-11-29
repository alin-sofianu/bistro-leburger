$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$jpegEncoder = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$jpegParams = New-Object System.Drawing.Imaging.EncoderParameters(1)
$jpegParams.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]85)
$files = @(Get-ChildItem -LiteralPath public\images\menu -File) + @(Get-Item -LiteralPath public\images\gourmet.jpg,public\images\pizza.jpg,public\images\pasta.jpg,public\images\american.jpg)
$before = ($files | Measure-Object -Property Length -Sum).Sum
foreach ($file in $files) {
  $image = [System.Drawing.Image]::FromFile($file.FullName)
  if ($image.Width -le 1100) { $image.Dispose(); continue }
  $width = 1100
  $height = [int]($image.Height * $width / $image.Width)
  $bitmap = New-Object System.Drawing.Bitmap($width, $height)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.DrawImage($image, 0, 0, $width, $height)
  $tempPath = Join-Path $PWD ('research/optimized-' + $file.Name)
  $bitmap.Save($tempPath, $jpegEncoder, $jpegParams)
  $graphics.Dispose(); $bitmap.Dispose(); $image.Dispose()
  Move-Item -LiteralPath $tempPath -Destination $file.FullName -Force
}
$after = ((@($files | ForEach-Object { Get-Item -LiteralPath $_.FullName })) | Measure-Object -Property Length -Sum).Sum
Write-Output ('Food photography: ' + $before + ' bytes to ' + $after + ' bytes.')
if (Test-Path -LiteralPath public\images\hero-original.png) {
  Move-Item -LiteralPath public\images\hero-original.png -Destination research\hero-original.png
}
