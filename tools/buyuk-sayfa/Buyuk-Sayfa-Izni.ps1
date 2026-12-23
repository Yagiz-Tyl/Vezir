# Oturum acan kullaniciya "Bellekteki sayfalari kilitle" (SeLockMemoryPrivilege) iznini verir: motor 2 MB'lik bellek
# sayfalarini ancak bu izinle kullanabilir. Bir kez yeter; izin bilgisayar yeniden baslayinca (ya da oturum kapatilip acilinca) gecerli olur.
# Geri almak icin: Buyuk-Sayfa-Izni.ps1 -Geri
param([string]$Sid = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value, [switch]$Geri)
$ErrorActionPreference = 'Stop'
$ps = [Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()
if (-not $ps.IsInRole([Security.Principal.WindowsBuiltInRole]::Administrator)) {
  $a = "-NoProfile -ExecutionPolicy Bypass -File `"$PSCommandPath`" -Sid $Sid" + $(if ($Geri) { ' -Geri' })
  Start-Process powershell.exe -Verb RunAs -ArgumentList $a
  exit
}
Add-Type -TypeDefinition @'
using System;
using System.ComponentModel;
using System.Runtime.InteropServices;
using System.Security.Principal;
public static class LsaIzin {
  [StructLayout(LayoutKind.Sequential)] struct OA { public int Length; public IntPtr Root, Name; public uint Attr; public IntPtr Sd, Qos; }
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct US { public ushort Length, Max; [MarshalAs(UnmanagedType.LPWStr)] public string Buffer; }
  [DllImport("advapi32.dll")] static extern uint LsaOpenPolicy(IntPtr sys, ref OA oa, uint access, out IntPtr h);
  [DllImport("advapi32.dll")] static extern uint LsaAddAccountRights(IntPtr h, byte[] sid, US[] r, uint n);
  [DllImport("advapi32.dll")] static extern uint LsaRemoveAccountRights(IntPtr h, byte[] sid, [MarshalAs(UnmanagedType.U1)] bool all, US[] r, uint n);
  [DllImport("advapi32.dll")] static extern uint LsaClose(IntPtr h);
  [DllImport("advapi32.dll")] static extern int LsaNtStatusToWinError(uint s);
  static void Bak(uint s) { if (s != 0) throw new Win32Exception(LsaNtStatusToWinError(s)); }
  public static void Uygula(string sidText, bool ver) {
    var s = new SecurityIdentifier(sidText); var b = new byte[s.BinaryLength]; s.GetBinaryForm(b, 0);
    var oa = new OA(); IntPtr h;
    Bak(LsaOpenPolicy(IntPtr.Zero, ref oa, 0x810, out h)); // POLICY_CREATE_ACCOUNT | POLICY_LOOKUP_NAMES
    try {
      const string ad = "SeLockMemoryPrivilege";
      var r = new[] { new US { Buffer = ad, Length = (ushort)(ad.Length * 2), Max = (ushort)(ad.Length * 2 + 2) } };
      Bak(ver ? LsaAddAccountRights(h, b, r, 1) : LsaRemoveAccountRights(h, b, false, r, 1));
    } finally { LsaClose(h); }
  }
}
'@
try {
  [LsaIzin]::Uygula($Sid, -not $Geri)
  if ($Geri) { Write-Host 'Izin geri alindi.' } else { Write-Host 'TAMAM: izin verildi. Simdi bilgisayari yeniden baslat.' -ForegroundColor Green }
} catch { Write-Host "OLMADI: $_" -ForegroundColor Red }
Read-Host 'Kapatmak icin Enter'
