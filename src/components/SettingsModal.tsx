import {Button, Input, Label, Modal, Separator, Switch, TextField, toast} from "@heroui/react";
import {useEffect, useState} from "react";
import type {AccountInfo} from "../../shared/api.ts";
import {api, ApiError} from "../lib/api.ts";
import {t} from "../lib/i18n.ts";
import {getState} from "../lib/state.ts";
import {getAutoSync, setAutoSync} from "../lib/sync.ts";
import {setAutoSyncCached} from "../lib/works.ts";

interface Props {
  isOpen: boolean;
  onOpenChange: (open: boolean) => void;
  onSignOut: () => void;
}

export function SettingsModal({isOpen, onOpenChange, onSignOut}: Props) {
  const [account, setAccount] = useState<AccountInfo | null>(null);
  const [name, setName] = useState("");
  const [autoSyncOn, setAutoSyncOn] = useState(true);
  const [saving, setSaving] = useState(false);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [settingPassword, setSettingPassword] = useState(false);
  const [unlinking, setUnlinking] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    const session = getState().session;
    if (!session || session.expired) return;
    void api.account(session.token).then((info) => {
      setAccount(info);
      setName(info.name ?? "");
    });
    void getAutoSync().then(setAutoSyncOn);
  }, [isOpen]);

  const token = () => getState().session?.token ?? "";

  const saveName = async () => {
    if (!account || name.trim() === (account.name ?? "")) return;
    setSaving(true);
    try {
      const result = await api.updateAccount(token(), {name: name.trim()});
      setAccount((prev) => prev ? {...prev, name: result.name} : prev);
      toast.success(t("settings.saved"));
    } catch {
      toast.warning(t("error.generic"));
    } finally {
      setSaving(false);
    }
  };

  const toggleAutoSync = async (value: boolean) => {
    setAutoSyncOn(value);
    setAutoSyncCached(value);
    await setAutoSync(value);
  };

  const doSetPassword = async () => {
    if (password.length < 8) return;
    setSettingPassword(true);
    try {
      await api.setPassword(token(), password);
      setAccount((prev) => prev ? {...prev, hasPassword: true} : prev);
      setPassword("");
      setShowPassword(false);
      toast.success(t("settings.passwordSet"));
    } catch (error) {
      toast.warning(error instanceof ApiError ? error.message : t("error.generic"));
    } finally {
      setSettingPassword(false);
    }
  };

  const doUnlink = async () => {
    if (!account?.hasPassword) {
      toast.warning(t("settings.needsPassword"));
      return;
    }
    setUnlinking(true);
    try {
      await api.unlinkIdentity(token());
      setAccount((prev) => prev ? {...prev, identityLinked: false} : prev);
      toast.success(t("settings.unlinked"));
    } catch (error) {
      toast.warning(error instanceof ApiError ? error.message : t("error.generic"));
    } finally {
      setUnlinking(false);
    }
  };

  if (!account) {
    return (
      <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
        <Modal.Container placement="auto">
          <Modal.Dialog className="sm:max-w-md" aria-label={t("settings.title")}>
            <Modal.CloseTrigger />
            <Modal.Header><Modal.Heading>{t("settings.title")}</Modal.Heading></Modal.Header>
            <Modal.Body><div className="h-32" /></Modal.Body>
          </Modal.Dialog>
        </Modal.Container>
      </Modal.Backdrop>
    );
  }

  return (
    <Modal.Backdrop isOpen={isOpen} onOpenChange={onOpenChange}>
      <Modal.Container placement="auto">
        <Modal.Dialog className="sm:max-w-md" aria-label={t("settings.title")}>
          <Modal.CloseTrigger />
          <Modal.Header><Modal.Heading>{t("settings.title")}</Modal.Heading></Modal.Header>
          <Modal.Body className="space-y-5">
            {/* Profile */}
            <section className="space-y-3">
              <h3 className="text-sm font-medium text-muted">{t("settings.profile")}</h3>
              <div className="space-y-2">
                <TextField aria-label={t("settings.name")} value={name} onChange={setName}>
                  <Label>{t("settings.name")}</Label>
                  <Input placeholder={t("settings.namePlaceholder")} maxLength={100} onBlur={() => void saveName()} onKeyDown={(e) => { if (e.key === "Enter") void saveName(); }} />
                </TextField>
                <TextField aria-label={t("settings.email")} isReadOnly value={account.email}>
                  <Label>{t("settings.email")}</Label>
                  <Input />
                </TextField>
              </div>
            </section>

            <Separator />

            {/* Sync preferences */}
            <section className="space-y-3">
              <h3 className="text-sm font-medium text-muted">{t("settings.sync")}</h3>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm">{t("settings.autoSync")}</p>
                  <p className="text-xs text-muted">{t("settings.autoSyncHint")}</p>
                </div>
                <Switch isSelected={autoSyncOn} onChange={toggleAutoSync} aria-label={t("settings.autoSync")} />
              </div>
            </section>

            <Separator />

            {/* Linked accounts */}
            <section className="space-y-3">
              <h3 className="text-sm font-medium text-muted">{t("settings.linkedAccounts")}</h3>
              <div className="space-y-2">
                {account.identityLinked ? (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm">{t("settings.identityLinked")}</span>
                    <Button size="sm" variant="tertiary" isPending={unlinking} onPress={() => void doUnlink()}>
                      {t("settings.unlinkIdentity")}
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-sm text-muted">{t("settings.identityNotLinked")}</span>
                    <Button size="sm" variant="secondary" onPress={() => { window.location.href = "/api/auth/signin"; }}>
                      {t("settings.linkIdentity")}
                    </Button>
                  </div>
                )}

                {/* Password section */}
                {!account.hasPassword && (
                  <div className="space-y-2 pt-1">
                    <p className="text-xs text-muted">{t("settings.needsPassword")}</p>
                    <div className="flex gap-2">
                      <Input
                        type={showPassword ? "text" : "password"}
                        placeholder={t("settings.password")}
                        value={password}
                        aria-label={t("settings.password")}
                        onChange={(e) => setPassword(e.target.value)}
                        minLength={8}
                        maxLength={128}
                        className="flex-1"
                      />
                      <Button size="sm" variant="secondary" isPending={settingPassword} isDisabled={password.length < 8} onPress={() => void doSetPassword()}>
                        {t("settings.setPassword")}
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </section>
          </Modal.Body>
          <Modal.Footer>
            <Button variant="tertiary" onPress={() => { onOpenChange(false); onSignOut(); }}>
              {t("common.signOut")}
            </Button>
            <Button variant="primary" isPending={saving} onPress={() => { void saveName().then(() => onOpenChange(false)); }}>
              {t("common.close")}
            </Button>
          </Modal.Footer>
        </Modal.Dialog>
      </Modal.Container>
    </Modal.Backdrop>
  );
}
