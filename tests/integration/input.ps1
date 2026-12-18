# This Source Code Form is subject to the terms of the Mozilla Public
# License, v. 2.0. If a copy of the MPL was not distributed with this
# file, You can obtain one at http://mozilla.org/MPL/2.0/.

# Sends real mouse and keyboard input, following commands given as lines via
# stdin. Each command is answered with a line "ok ..." or "error ...".
$ErrorActionPreference = 'Stop'
Add-Type @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
public static class Native {
  [StructLayout(LayoutKind.Sequential)] public struct POINT { public int X; public int Y; }
  [StructLayout(LayoutKind.Sequential)] public struct MOUSEINPUT { public int dx; public int dy; public uint mouseData; public uint dwFlags; public uint time; public IntPtr dwExtraInfo; }
  [StructLayout(LayoutKind.Sequential)] public struct INPUT { public uint type; public MOUSEINPUT mi; }
  public delegate bool EnumWindowsProc(IntPtr window, IntPtr parameter);
  [DllImport("user32.dll")] public static extern bool SetProcessDpiAwarenessContext(IntPtr value);
  [DllImport("user32.dll")] public static extern uint SendInput(uint count, INPUT[] inputs, int size);
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT point);
  [DllImport("user32.dll")] public static extern int GetSystemMetrics(int index);
  [DllImport("user32.dll")] public static extern IntPtr WindowFromPoint(POINT point);
  [DllImport("user32.dll")] public static extern uint GetWindowThreadProcessId(IntPtr window, out uint processId);
  [DllImport("user32.dll")] public static extern bool EnumWindows(EnumWindowsProc callback, IntPtr parameter);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr window);
  [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr window, IntPtr after, int x, int y, int cx, int cy, uint flags);
  [StructLayout(LayoutKind.Sequential)] public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }
  [DllImport("user32.dll")] public static extern bool GetWindowRect(IntPtr window, out RECT rect);
  [DllImport("user32.dll")] public static extern void keybd_event(byte key, byte scan, uint flags, IntPtr extra);

  public static void Mouse(uint flags, int x, int y) {
    var input = new INPUT[1];
    input[0].type = 0;
    input[0].mi.dx = x;
    input[0].mi.dy = y;
    input[0].mi.dwFlags = flags;
    if (SendInput(1, input, Marshal.SizeOf(typeof(INPUT))) != 1)
      throw new Exception("SendInput failed (is the screen locked?)");
  }

  public static void Move(int x, int y) {
    int left = GetSystemMetrics(76), top = GetSystemMetrics(77), width = GetSystemMetrics(78), height = GetSystemMetrics(79);
    // MOVE | ABSOLUTE | VIRTUALDESK
    Mouse(0x0001 | 0x8000 | 0x4000, (int)Math.Ceiling((x - left) * 65536.0 / width), (int)Math.Ceiling((y - top) * 65536.0 / height));
  }

  static List<IntPtr> WindowsOf(uint processId) {
    var windows = new List<IntPtr>();
    EnumWindows((window, parameter) => {
      uint owner;
      GetWindowThreadProcessId(window, out owner);
      if (owner == processId)
        windows.Add(window);
      return true;
    }, IntPtr.Zero);
    return windows;
  }

  // positions of windows of the process, to investigate failures
  public static string Describe(uint processId) {
    var descriptions = new List<string>();
    foreach (var window in WindowsOf(processId)) {
      RECT rect;
      GetWindowRect(window, out rect);
      if (rect.Right > rect.Left && rect.Bottom > rect.Top)
        descriptions.Add(String.Format("{0},{1}-{2},{3}{4}", rect.Left, rect.Top, rect.Right, rect.Bottom, IsWindowVisible(window) ? "" : " (hidden)"));
    }
    return String.Join("; ", descriptions.ToArray());
  }

  // moves all windows of the process to the front
  public static void Raise(uint processId) {
    foreach (var window in WindowsOf(processId)) {
      if (!IsWindowVisible(window))
        continue;
      // topmost, then not topmost: NOSIZE | NOMOVE
      SetWindowPos(window, new IntPtr(-1), 0, 0, 0, 0, 3);
      SetWindowPos(window, new IntPtr(-2), 0, 0, 0, 0, 3);
    }
  }
}
'@
# coordinates are in physical pixels
[void][Native]::SetProcessDpiAwarenessContext([IntPtr](-4))

$buttons = @{ left = @(0x0002, 0x0004); right = @(0x0008, 0x0010); middle = @(0x0020, 0x0040) }
$keys = @{ escape = 0x1B; control = 0x11 }
$pressedButtons = @{}
$pressedKeys = @{}
$last = $null

function Assert-NotTouched {
  if ($null -eq $script:last) { return }
  $point = New-Object Native+POINT
  [void][Native]::GetCursorPos([ref]$point)
  if ([Math]::Abs($point.X - $script:last[0]) -gt 2 -or [Math]::Abs($point.Y - $script:last[1]) -gt 2) {
    throw "the pointer was moved by someone else: $($point.X),$($point.Y) instead of $($script:last -join ',')"
  }
}

# releases all of pressed buttons and keys
function Reset-Input {
  # dragging is canceled, not to drop anything on unexpected places
  if ($script:pressedButtons.ContainsKey('left')) {
    [Native]::keybd_event($keys['escape'], 0, 0, [IntPtr]::Zero)
    [Native]::keybd_event($keys['escape'], 0, 2, [IntPtr]::Zero)
  }
  foreach ($button in @($script:pressedButtons.Keys)) { [Native]::Mouse($buttons[$button][1], 0, 0) }
  foreach ($key in @($script:pressedKeys.Keys)) { [Native]::keybd_event($keys[$key], 0, 2, [IntPtr]::Zero) }
  $script:pressedButtons.Clear()
  $script:pressedKeys.Clear()
  $script:last = $null
}

try {
  while ($null -ne ($line = [Console]::In.ReadLine())) {
    $command, $a, $b = $line -split ' '
    try {
      $result = 'ok'
      switch ($command) {
        'move' { Assert-NotTouched; [Native]::Move([int]$a, [int]$b); $last = @([int]$a, [int]$b) }
        'down' { Assert-NotTouched; [Native]::Mouse($buttons[$a][0], 0, 0); $pressedButtons[$a] = $true }
        'up' { Assert-NotTouched; [Native]::Mouse($buttons[$a][1], 0, 0); $pressedButtons.Remove($a) }
        'keydown' { [Native]::keybd_event($keys[$a], 0, 0, [IntPtr]::Zero); $pressedKeys[$a] = $true }
        'keyup' { [Native]::keybd_event($keys[$a], 0, 2, [IntPtr]::Zero); $pressedKeys.Remove($a) }
        'owner' {
          $point = New-Object Native+POINT
          $point.X = [int]$a
          $point.Y = [int]$b
          $processId = [uint32]0
          [void][Native]::GetWindowThreadProcessId([Native]::WindowFromPoint($point), [ref]$processId)
          $result = "ok $processId"
        }
        'raise' { [Native]::Raise([uint32]$a) }
        'windows' { $result = "ok $([Native]::Describe([uint32]$a))" }
        'reset' { Reset-Input }
      }
    }
    catch { $result = "error $($_.Exception.Message)" }
    [Console]::Out.WriteLine($result)
  }
}
finally {
  Reset-Input
}
