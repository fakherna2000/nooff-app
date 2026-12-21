$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Drawing
$root = Split-Path $PSScriptRoot
$source = Join-Path $PSScriptRoot 'tekfa-cream.png'
$image = [Drawing.Image]::FromFile($source)
function Export-Icon($relative, [int]$size, [double]$scale = 1) {
    $bitmap = New-Object Drawing.Bitmap $size, $size, ([Drawing.Imaging.PixelFormat]::Format24bppRgb)
    $graphics = [Drawing.Graphics]::FromImage($bitmap)
    try {
        $graphics.Clear([Drawing.ColorTranslator]::FromHtml('#f8f0e6'))
        $graphics.InterpolationMode = [Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
        $graphics.PixelOffsetMode = [Drawing.Drawing2D.PixelOffsetMode]::HighQuality
        $side = [int][Math]::Round($size * $scale)
        $offset = [int][Math]::Floor(($size - $side) / 2)
        $graphics.DrawImage($image, $offset, $offset, $side, $side)
        $bitmap.Save((Join-Path $root $relative), [Drawing.Imaging.ImageFormat]::Png)
    } finally { $graphics.Dispose(); $bitmap.Dispose() }
}
try {
    Export-Icon 'public/icon-192.png' 192
    Export-Icon 'public/icon-512.png' 512
    Export-Icon 'public/apple-touch-icon.png' 180
    Export-Icon 'public/icon-maskable.png' 512 0.9
    Export-Icon 'scripts/android-foreground.png' 432 0.69
    Export-Icon 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png' 1024
    $encoded = [Convert]::ToBase64String([IO.File]::ReadAllBytes((Join-Path $root 'public/icon-512.png')))
    $svg = "<svg xmlns='http://www.w3.org/2000/svg' xmlns:xlink='http://www.w3.org/1999/xlink' viewBox='0 0 512 512'><image width='512' height='512' xlink:href='data:image/png;base64,$encoded'/></svg>"
    foreach ($file in 'icon.svg','favicon.svg') {
        [IO.File]::WriteAllText((Join-Path $root "public/$file"), $svg)
    }
} finally { $image.Dispose() }
