$ErrorActionPreference = "Stop"
$ua = "KosmosSite/1.0 (educational demo; contact: local)"
$dir = "s:\kosmos\tex"
New-Item -ItemType Directory -Force $dir | Out-Null
$c = "https://upload.wikimedia.org/wikipedia/commons"
$t = "https://upload.wikimedia.org/wikipedia/commons/thumb"
$files = [ordered]@{
  "milkyway.jpg"   = "$c/8/85/Solarsystemscope_texture_8k_stars_milky_way.jpg"
  "sun.jpg"        = "$t/a/a4/Solarsystemscope_texture_8k_sun.jpg/1920px-Solarsystemscope_texture_8k_sun.jpg"
  "mercury.jpg"    = "$t/2/27/Solarsystemscope_texture_8k_mercury.jpg/1920px-Solarsystemscope_texture_8k_mercury.jpg"
  "venus.jpg"      = "$t/5/57/Solarsystemscope_texture_4k_venus_atmosphere.jpg/1920px-Solarsystemscope_texture_4k_venus_atmosphere.jpg"
  "earth_day.jpg"  = "$t/0/04/Solarsystemscope_texture_8k_earth_daymap.jpg/3840px-Solarsystemscope_texture_8k_earth_daymap.jpg"
  "earth_night.jpg"= "$t/b/b3/Solarsystemscope_texture_8k_earth_nightmap.jpg/1920px-Solarsystemscope_texture_8k_earth_nightmap.jpg"
  "earth_clouds.jpg"="$t/7/7a/Solarsystemscope_texture_8k_earth_clouds.jpg/1920px-Solarsystemscope_texture_8k_earth_clouds.jpg"
  "earth_normal.jpg"="$t/5/53/Solarsystemscope_texture_2k_earth_normal_map.tif/lossy-page1-1920px-Solarsystemscope_texture_2k_earth_normal_map.tif.jpg"
  "earth_spec.jpg" = "$t/d/db/Solarsystemscope_texture_2k_earth_specular_map.tif/lossy-page1-1920px-Solarsystemscope_texture_2k_earth_specular_map.tif.jpg"
  "moon.jpg"       = "$t/d/d1/Solarsystemscope_texture_8k_moon.jpg/1920px-Solarsystemscope_texture_8k_moon.jpg"
  "mars.jpg"       = "$t/7/70/Solarsystemscope_texture_8k_mars.jpg/1920px-Solarsystemscope_texture_8k_mars.jpg"
  "jupiter.jpg"    = "$t/5/5e/Solarsystemscope_texture_8k_jupiter.jpg/1920px-Solarsystemscope_texture_8k_jupiter.jpg"
  "saturn.jpg"     = "$t/1/1e/Solarsystemscope_texture_8k_saturn.jpg/1920px-Solarsystemscope_texture_8k_saturn.jpg"
  "saturn_ring.png"= "$c/2/29/Solarsystemscope_texture_8k_saturn_ring_alpha.png"
  "uranus.jpg"     = "$c/9/95/Solarsystemscope_texture_2k_uranus.jpg"
  "neptune.jpg"    = "$c/1/1e/Solarsystemscope_texture_2k_neptune.jpg"
}
foreach ($k in $files.Keys) {
  $out = Join-Path $dir $k
  try {
    Invoke-WebRequest -Uri $files[$k] -UserAgent $ua -OutFile $out -UseBasicParsing
    "{0,-18} {1,8} KB" -f $k, [int]((Get-Item $out).Length/1024)
  } catch { "{0,-18} FAILED: {1}" -f $k, $_.Exception.Message }
  Start-Sleep -Milliseconds 600
}
