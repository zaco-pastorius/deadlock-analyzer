; Carries an installation made under the old product name ("Deadlock Analyzer")
; over to the new one, so that an update never leaves two apps side by side.
;
; Tauri derives the uninstall key, the shortcut names and the default folder from
; productName. App settings live in a folder named after the bundle identifier
; (win.dlaz.analyzer), so a new name does not touch them.

; The language question is off in tauri.conf.json: its saved answer is stored under the
; product name too, so every update from the old name would stop and ask again. The
; installer follows the Windows language instead (English when it is not Japanese).

!define DLAZ_OLD_NAME "Deadlock Analyzer"
!define DLAZ_OLD_UNINSTKEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\${DLAZ_OLD_NAME}"

Var DlazOldUninstaller ; quoted uninstall.exe of an old .exe installation, empty if there is none
Var DlazTakeOver       ; 1 when this installer upgrades that installation in its own folder
Var DlazFromMsi        ; 1 when an old .msi installation was removed
Var DlazIndex
Var DlazKey
Var DlazValue
Var DlazExitCode

; An existing shortcut keeps its pin and notification settings when it is renamed
!macro DLAZ_RENAME_SHORTCUT folder
  ${If} ${FileExists} "${folder}\${DLAZ_OLD_NAME}.lnk"
    ${If} ${FileExists} "${folder}\${PRODUCTNAME}.lnk"
      Delete "${folder}\${DLAZ_OLD_NAME}.lnk"
    ${Else}
      Rename "${folder}\${DLAZ_OLD_NAME}.lnk" "${folder}\${PRODUCTNAME}.lnk"
    ${EndIf}
  ${EndIf}
!macroend

!macro DLAZ_CREATE_SHORTCUT folder
  ${IfNot} ${FileExists} "${folder}\${PRODUCTNAME}.lnk"
    CreateShortcut "${folder}\${PRODUCTNAME}.lnk" "$INSTDIR\${MAINBINARYNAME}.exe"
    !ifmacrodef SetLnkAppUserModelId
      !insertmacro SetLnkAppUserModelId "${folder}\${PRODUCTNAME}.lnk"
    !endif
  ${EndIf}
!macroend

!macro NSIS_HOOK_PREINSTALL
  ; Old .exe installation
  StrCpy $DlazTakeOver 0
  ReadRegStr $DlazOldUninstaller HKCU "${DLAZ_OLD_UNINSTKEY}" "UninstallString"
  ${If} $DlazOldUninstaller != ""
    StrCpy $DlazValue $DlazOldUninstaller -1 1
    ${GetParent} $DlazValue $DlazValue
    ReadRegStr $DlazKey HKCU "${UNINSTKEY}" "UninstallString"
    ${If} $DlazKey != ""
      ; Both names are installed: keep the new one, remove the old one with its own uninstaller
      ExecWait '$DlazOldUninstaller /S _?=$DlazValue' $DlazExitCode
      Delete "$DlazValue\uninstall.exe"
      RMDir "$DlazValue"
    ${ElseIf} $DlazValue != ""
      StrCpy $DlazTakeOver 1
      StrCpy $INSTDIR $DlazValue
      SetOutPath $INSTDIR
    ${EndIf}
  ${EndIf}

  ; Old .msi installation, registered under a product code
  StrCpy $DlazFromMsi 0
  StrCpy $DlazIndex 0
  ${Do}
    EnumRegKey $DlazKey HKLM "${WINDOWSUNINSTKEY}" $DlazIndex
    ${If} $DlazKey == ""
      ${ExitDo}
    ${EndIf}
    IntOp $DlazIndex $DlazIndex + 1
    ReadRegStr $DlazValue HKLM "${WINDOWSUNINSTKEY}\$DlazKey" "DisplayName"
    ${If} $DlazValue == "${DLAZ_OLD_NAME}"
      ReadRegStr $DlazValue HKLM "${WINDOWSUNINSTKEY}\$DlazKey" "Publisher"
      ReadRegDWORD $DlazExitCode HKLM "${WINDOWSUNINSTKEY}\$DlazKey" "WindowsInstaller"
      ${If} $DlazValue == "${MANUFACTURER}"
      ${AndIf} $DlazExitCode = 1
        ClearErrors
        ExecWait '"$SYSDIR\msiexec.exe" /X$DlazKey /passive /norestart' $DlazExitCode
        ${If} ${Errors}
          StrCpy $DlazExitCode 1
        ${EndIf}
        ; 3010 means success with a restart pending
        ${If} $DlazExitCode <> 0
        ${AndIf} $DlazExitCode <> 3010
          ; Keep the working old version rather than installing a second one
          Abort "Could not remove the previous version (code $DlazExitCode)."
        ${EndIf}
        StrCpy $DlazFromMsi 1
        ${ExitDo}
      ${EndIf}
    ${EndIf}
  ${Loop}
  ClearErrors
!macroend

!macro NSIS_HOOK_POSTINSTALL
  ${If} $DlazTakeOver = 1
    DeleteRegKey HKCU "${DLAZ_OLD_UNINSTKEY}"
    DeleteRegKey HKCU "${MANUKEY}\${DLAZ_OLD_NAME}"
    !insertmacro DLAZ_RENAME_SHORTCUT "$SMPROGRAMS"
    !insertmacro DLAZ_RENAME_SHORTCUT "$DESKTOP"
  ${EndIf}
  ${If} $DlazFromMsi = 1
    ; Removing the .msi also removed its shortcuts, and an update does not create any
    !insertmacro DLAZ_CREATE_SHORTCUT "$SMPROGRAMS"
    !insertmacro DLAZ_CREATE_SHORTCUT "$DESKTOP"
  ${EndIf}

  ; The updater in v1.2.0 and in betas up to v1.2.23 promises a restart but does not ask the
  ; installer for one (/R), so the app would stay closed
  ${If} $UpdateMode = 1
    ${GetOptions} $CMDLINE "/R" $DlazValue
    ${If} ${Errors}
      Call RunMainBinary
    ${EndIf}
    ClearErrors
  ${EndIf}
!macroend
