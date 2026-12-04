# Shows an empty window which accepts no drop, to drop things on outside of
# Firefox safely: dropping on the desktop or other applications may have side
# effects. The position and the size are given in physical pixels.
param([int]$x, [int]$y, [int]$width, [int]$height)
Add-Type -AssemblyName System.Windows.Forms
Add-Type 'using System; using System.Runtime.InteropServices; public static class Dpi { [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr value); }'
[void][Dpi]::SetProcessDpiAwarenessContext([IntPtr](-4))
$form = New-Object Windows.Forms.Form
$form.Text = 'TST integration test'
$form.StartPosition = 'Manual'
$form.Location = New-Object Drawing.Point($x, $y)
$form.Size = New-Object Drawing.Size($width, $height)
$form.TopMost = $true
$form.Add_Shown({ [Console]::Out.WriteLine("ready $PID") })
# not to be left, if the test runner is killed
$timer = New-Object Windows.Forms.Timer
$timer.Interval = 60000
$timer.Add_Tick({ $form.Close() })
$timer.Start()
[Windows.Forms.Application]::Run($form)
