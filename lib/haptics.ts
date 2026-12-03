"use client";

/**
 * Mobile Haptic Engine for Web
 *
 * - Android / Chrome: uses navigator.vibrate()
 * - iOS 17.4+ / 18+ Safari / WebKit: uses the native <input type="checkbox" switch>
 *   Taptic Engine trigger kept inside the viewport so WebKit does not cull it.
 */

export type HapticType = "selection" | "impact" | "success" | "warning" | "error" | "digit";

let iosSwitchLabel: HTMLLabelElement | null = null;
let lastIosHapticAt = 0;

function triggerIosSwitchHaptic() {
  if (typeof document === "undefined") return;
  const now = Date.now();
  if (now - lastIosHapticAt < 28) return;
  lastIosHapticAt = now;

  try {
    if (!iosSwitchLabel) {
      const id = "probae-ios-haptic-switch";
      const label = document.createElement("label");
      label.htmlFor = id;
      label.setAttribute("aria-hidden", "true");
      label.style.position = "fixed";
      label.style.bottom = "0";
      label.style.left = "0";
      label.style.width = "1px";
      label.style.height = "1px";
      label.style.opacity = "0.001";
      label.style.overflow = "hidden";
      label.style.pointerEvents = "none";
      label.style.zIndex = "-1";

      const input = document.createElement("input");
      input.id = id;
      input.type = "checkbox";
      input.setAttribute("switch", "");
      label.appendChild(input);
      document.body.appendChild(label);
      iosSwitchLabel = label;
    }
    iosSwitchLabel.click();
  } catch {
    // Ignore on unsupported browsers
  }
}

export function triggerHaptic(type: HapticType = "selection") {
  if (typeof window === "undefined") return;

  // Modern Android / Chrome Web Vibration API
  if ("vibrate" in navigator && typeof navigator.vibrate === "function") {
    try {
      switch (type) {
        case "digit":
        case "selection":
          navigator.vibrate(12);
          return;
        case "impact":
          navigator.vibrate(25);
          return;
        case "success":
          navigator.vibrate([20, 50, 30]);
          return;
        case "warning":
          navigator.vibrate([30, 40, 30]);
          return;
        case "error":
          navigator.vibrate([40, 40, 40, 40, 60]);
          return;
      }
    } catch {
      // Fallback below
    }
  }

  // iOS Safari Taptic Engine fallback
  triggerIosSwitchHaptic();
}
