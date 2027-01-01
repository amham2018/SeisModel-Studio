; The installer, built with Inno Setup on GitHub. It needs no administrator rights: the program goes to the user's own programs folder.
#define Name "SeisModel Studio"
#ifndef Version
  #define Version "0.0.0"
#endif

[Setup]
AppId={{7B0C1F7E-5B0D-4B58-9C0E-5E15A0DE5B16}
AppName={#Name}
AppVersion={#Version}
AppVerName={#Name} {#Version}
AppPublisher=Ameur Hamdane
AppPublisherURL=https://amham2018.github.io/SeisModel-Studio/
AppCopyright=Copyright (c) 2026-2027 Ameur Hamdane. All rights reserved.
VersionInfoVersion={#Version}.0
DefaultDirName={autopf}\{#Name}
DefaultGroupName={#Name}
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog commandline
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0.17763
OutputDir=.
OutputBaseFilename=SeisModel-Studio-Setup
SetupIconFile=setup.ico
UninstallDisplayIcon={app}\SeisModel-Studio.exe
UninstallDisplayName={#Name}
WizardStyle=modern
Compression=lzma2/max
SolidCompression=yes
ChangesAssociations=yes
CloseApplications=yes

[Tasks]
Name: desktopicon; Description: "An icon on the desktop"
Name: projects; Description: "Open .seismodel projects with a double click"
Name: openwith; Description: "Offer {#Name} under ""Open with"" for SEG-Y and LAS files"

[Files]
Source: "SeisModel-Studio.exe"; DestDir: "{app}"; Flags: ignoreversion
Source: "licenses\*"; DestDir: "{app}\licenses"; Flags: ignoreversion

[Icons]
Name: "{autoprograms}\{#Name}"; Filename: "{app}\SeisModel-Studio.exe"
Name: "{autodesktop}\{#Name}"; Filename: "{app}\SeisModel-Studio.exe"; Tasks: desktopicon

[Registry]
Root: HKA; Subkey: "Software\Classes\SeisModelStudio.Project"; ValueType: string; ValueData: "SeisModel Studio project"; Flags: uninsdeletekey; Tasks: projects
Root: HKA; Subkey: "Software\Classes\SeisModelStudio.Project\DefaultIcon"; ValueType: string; ValueData: "{app}\SeisModel-Studio.exe,0"; Tasks: projects
Root: HKA; Subkey: "Software\Classes\SeisModelStudio.Project\shell\open\command"; ValueType: string; ValueData: """{app}\SeisModel-Studio.exe"" ""%1"""; Tasks: projects
Root: HKA; Subkey: "Software\Classes\.seismodel"; ValueType: string; ValueData: "SeisModelStudio.Project"; Flags: uninsdeletevalue; Tasks: projects
Root: HKA; Subkey: "Software\Classes\.seismodel\OpenWithProgids"; ValueType: string; ValueName: "SeisModelStudio.Project"; ValueData: ""; Flags: uninsdeletevalue; Tasks: projects
Root: HKA; Subkey: "Software\Classes\SeisModelStudio.Data"; ValueType: string; ValueData: "Seismic or well data"; Flags: uninsdeletekey; Tasks: openwith
Root: HKA; Subkey: "Software\Classes\SeisModelStudio.Data\shell\open\command"; ValueType: string; ValueData: """{app}\SeisModel-Studio.exe"" ""%1"""; Tasks: openwith
Root: HKA; Subkey: "Software\Classes\.sgy\OpenWithProgids"; ValueType: string; ValueName: "SeisModelStudio.Data"; ValueData: ""; Flags: uninsdeletevalue; Tasks: openwith
Root: HKA; Subkey: "Software\Classes\.segy\OpenWithProgids"; ValueType: string; ValueName: "SeisModelStudio.Data"; ValueData: ""; Flags: uninsdeletevalue; Tasks: openwith
Root: HKA; Subkey: "Software\Classes\.las\OpenWithProgids"; ValueType: string; ValueName: "SeisModelStudio.Data"; ValueData: ""; Flags: uninsdeletevalue; Tasks: openwith

[Run]
Filename: "{app}\SeisModel-Studio.exe"; Description: "Start {#Name}"; Flags: nowait postinstall skipifsilent
