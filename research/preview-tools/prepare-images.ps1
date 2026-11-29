$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$encoder = [System.Drawing.Imaging.ImageCodecInfo]::GetImageEncoders() | Where-Object { $_.MimeType -eq 'image/jpeg' }
$parameters = New-Object System.Drawing.Imaging.EncoderParameters(1)
$parameters.Param[0] = New-Object System.Drawing.Imaging.EncoderParameter([System.Drawing.Imaging.Encoder]::Quality, [long]88)
function Save-Jpeg($source, $destination, $maxWidth) {
  $image = [System.Drawing.Image]::FromFile((Join-Path $PWD $source))
  $width = [Math]::Min($maxWidth, $image.Width)
  $height = [int]($image.Height * $width / $image.Width)
  $bitmap = New-Object System.Drawing.Bitmap($width, $height)
  $graphics = [System.Drawing.Graphics]::FromImage($bitmap)
  $graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
  $graphics.DrawImage($image, 0, 0, $width, $height)
  $bitmap.Save((Join-Path $PWD $destination), $encoder, $parameters)
  $graphics.Dispose(); $bitmap.Dispose(); $image.Dispose()
}
Save-Jpeg 'research/hero-original.png' 'public/images/hero-poster.jpg' 1920
Save-Jpeg 'research/hero-original.png' 'public/images/hero-mobile.jpg' 960
Copy-Item -LiteralPath public\images\hero-poster.jpg -Destination public\og-image.jpg -Force
Write-Output 'Prepared optimized hero posters.'
