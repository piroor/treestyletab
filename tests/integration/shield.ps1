# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.

# Shows an empty window which accepts no drop, to drop things on outside of
# Firefox safely: dropping on the desktop or other applications may have side
# effects. The position and the size are given in physical pixels.
param([int]$x, [int]$y, [int]$width, [int]$height)
Add-Type -AssemblyName System.Windows.Forms
Add-Type @'
using System;
using System.Runtime.InteropServices;
public static class Native {
  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr value);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int cx, int cy, uint flags);
}
'@
[void][Native]::SetProcessDpiAwarenessContext([IntPtr](-4))
$form = New-Object Windows.Forms.Form
$form.Text = 'TST integration test'
$form.StartPosition = 'Manual'
$form.Location = New-Object Drawing.Point($x, $y)
$form.Size = New-Object Drawing.Size($width, $height)
$form.TopMost = $true
$form.Add_Shown({
  # The window may not come to the front without this, for example on GitHub
  # Actions. TOPMOST, with NOSIZE | NOMOVE | SHOWWINDOW
  [void][Native]::SetWindowPos($form.Handle, [IntPtr](-1), 0, 0, 0, 0, 0x43)
  [Console]::Out.WriteLine("ready $PID")
})
# not to be left, if the test runner is killed
$timer = New-Object Windows.Forms.Timer
$timer.Interval = 60000
$timer.Add_Tick({ $form.Close() })
$timer.Start()
[Windows.Forms.Application]::Run($form)
