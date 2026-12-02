import { ReactNode, useState } from "react";
import { Bell, BellOff, BellRing, Download, KeyRound, Share, SquarePlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Switch } from "@/components/ui/switch";
import { useInstallPrompt, usePushNotifications } from "@/hooks/usePwa";
import { useChurchName } from "@/hooks/useChurchName";
import { cn } from "@/lib/utils";
import { ChangePasswordDialog } from "@/components/ChangePasswordDialog";

function useInstallAction() {
  const { showInstall, canPrompt, isIos, install } = useInstallPrompt();
  const [iosHelp, setIosHelp] = useState(false);
  const churchName = useChurchName();

  const run = async () => {
    if (canPrompt) {
      const outcome = await install();
      if (outcome === "accepted") toast.success("App installed. Find it on your home screen.");
      return;
    }
    if (isIos) setIosHelp(true);
  };

  const helpDialog = (
    <Dialog open={iosHelp} onOpenChange={setIosHelp}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Add {churchName} to your Home Screen</DialogTitle>
          <DialogDescription>Install the app on your iPhone or iPad in two steps.</DialogDescription>
        </DialogHeader>
        <ol className="space-y-3 text-sm">
          <li className="flex items-center gap-3">
            <Share className="h-5 w-5 shrink-0 text-primary" />
            <span>
              Tap the <strong>Share</strong> button in Safari's toolbar.
            </span>
          </li>
          <li className="flex items-center gap-3">
            <SquarePlus className="h-5 w-5 shrink-0 text-primary" />
            <span>
              Choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.
            </span>
          </li>
        </ol>
      </DialogContent>
    </Dialog>
  );

  return { showInstall, run, helpDialog };
}

export function InstallAppButton({ variant = "icon", className }: { variant?: "icon" | "full"; className?: string }) {
  const { showInstall, run, helpDialog } = useInstallAction();
  if (!showInstall) return null;
  return (
    <>
      {variant === "icon" ? (
        <Button variant="ghost" size="icon" aria-label="Install app" title="Install app" onClick={run} className={className}>
          <Download className="h-5 w-5" />
        </Button>
      ) : (
        <Button variant="outline" onClick={run} className={cn("gap-2", className)}>
          <Download className="h-4 w-4" />
          Install app
        </Button>
      )}
      {helpDialog}
    </>
  );
}

const STATE_COPY: Record<string, { title: string; body: string }> = {
  unsupported: { title: "Not available", body: "This browser does not support notifications. Install the app or use Chrome." },
  "disabled-on-server": { title: "Not set up yet", body: "Notifications have not been configured by the church office." },
  blocked: { title: "Blocked", body: "Notifications are blocked. Allow them in your browser's site settings, then try again." },
  off: { title: "Off on this device", body: "Turn on to get announcements, events, tasks and blessing replies." },
  on: { title: "On for this device", body: "You will receive church updates here, even when the app is closed." },
  loading: { title: "Checking…", body: "" },
};

export function NotificationsPanel() {
  const { state, busy, subscribe, unsubscribe, sendTest } = usePushNotifications();
  const copy = STATE_COPY[state];
  const on = state === "on";
  const toggleable = state === "on" || state === "off";

  const toggle = async (next: boolean) => {
    try {
      if (next) {
        await subscribe();
        toast.success("Notifications turned on");
      } else {
        await unsubscribe();
        toast.success("Notifications turned off");
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not update notifications");
    }
  };

  const test = async () => {
    try {
      await sendTest();
      toast.success("Test notification sent");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Test failed");
    }
  };

  return (
    <div>
      <div className="flex items-start justify-between gap-3">
        <div className="space-y-1">
          <p className="text-sm font-semibold">Push notifications</p>
          <p className="text-xs font-medium text-muted-foreground">{copy.title}</p>
        </div>
        <Switch checked={on} disabled={!toggleable || busy} onCheckedChange={toggle} aria-label="Turn notifications on or off for this device" />
      </div>
      {copy.body && <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{copy.body}</p>}
      {on && (
        <Button variant="outline" size="sm" className="mt-3 w-full" onClick={test} disabled={busy}>
          Send a test notification
        </Button>
      )}
    </div>
  );
}

export function NotificationsButton() {
  const { state } = usePushNotifications();
  const on = state === "on";
  const Icon = on ? BellRing : state === "blocked" || state === "unsupported" ? BellOff : Bell;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="ghost" size="icon" aria-label="Notification settings" title="Notifications">
          <Icon className={cn("h-5 w-5", on && "text-secondary")} />
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-72">
        <NotificationsPanel />
      </PopoverContent>
    </Popover>
  );
}

export function useDeviceMenu(): { items: ReactNode; overlays: ReactNode } {
  const { showInstall, run, helpDialog } = useInstallAction();
  const [notifOpen, setNotifOpen] = useState(false);
  const [passwordOpen, setPasswordOpen] = useState(false);
  const items = (
    <>
      <DropdownMenuItem onSelect={() => setPasswordOpen(true)}>
        <KeyRound className="mr-2 h-4 w-4" />
        Change password
      </DropdownMenuItem>
      <DropdownMenuItem onSelect={() => setNotifOpen(true)}>
        <Bell className="mr-2 h-4 w-4" />
        Notification settings
      </DropdownMenuItem>
      {showInstall && (
        <DropdownMenuItem onSelect={() => run()}>
          <Download className="mr-2 h-4 w-4" />
          Install app
        </DropdownMenuItem>
      )}
    </>
  );
  const overlays = (
    <>
      {helpDialog}
      <ChangePasswordDialog open={passwordOpen} onOpenChange={setPasswordOpen} />
      <Dialog open={notifOpen} onOpenChange={setNotifOpen}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Notifications on this device</DialogTitle>
            <DialogDescription>Choose whether this phone or computer receives church updates.</DialogDescription>
          </DialogHeader>
          <NotificationsPanel />
        </DialogContent>
      </Dialog>
    </>
  );
  return { items, overlays };
}

export function DeviceCard() {
  return (
    <div className="space-y-4 rounded-xl border bg-card p-4">
      <NotificationsPanel />
      <InstallAppButton variant="full" className="w-full" />
    </div>
  );
}
