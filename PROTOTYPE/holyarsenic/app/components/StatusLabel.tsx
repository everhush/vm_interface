import { UiIcon, type IconName } from "./UiIcon";

const toneIcons = {
  neutral: "server",
  running: "activity",
  stopped: "stop",
  pending: "clock",
  success: "check",
  failed: "warning",
  info: "signal",
  preview: "flask",
} as const;

type StatusTone = keyof typeof toneIcons;

function statusTone(label: string): StatusTone {
  switch (label.toLowerCase()) {
    case "running":
      return "running";
    case "stopped":
    case "halted":
      return "stopped";
    case "pending":
    case "loading":
    case "starting":
    case "stopping":
    case "provisioning":
    case "scheduling":
    case "accepted":
    case "expired":
      return "pending";
    case "active":
    case "succeeded":
      return "success";
    case "failed":
    case "error":
    case "crashloopbackoff":
    case "rejected":
    case "revoked":
      return "failed";
    default:
      return "neutral";
  }
}

export function StatusLabel({
  children,
  tone = statusTone(String(children)),
  icon = toneIcons[tone],
}: {
  children: string | number;
  tone?: StatusTone;
  icon?: IconName;
}) {
  return (
    <span className="status-label" data-tone={tone}>
      <UiIcon name={icon} />
      <span className="status-label-text">{children}</span>
    </span>
  );
}
