import { DriveError, type PickerToken } from "./drive-http";

export type PickedFile = { id: string; resource_key?: string };

type PickerView = {
  setIncludeFolders(value: boolean): PickerView;
  setSelectFolderEnabled(value: boolean): PickerView;
};
type PickerResult = {
  action: string;
  docs?: { id?: string; resourceKey?: string }[];
};
type PickerBuilder = {
  setAppId(value: string): PickerBuilder;
  setDeveloperKey(value: string): PickerBuilder;
  setOAuthToken(value: string): PickerBuilder;
  setOrigin(value: string): PickerBuilder;
  setMaxItems(value: number): PickerBuilder;
  addView(value: PickerView): PickerBuilder;
  enableFeature(value: string): PickerBuilder;
  setCallback(action: (result: PickerResult) => void): PickerBuilder;
  build(): { setVisible(value: boolean): void };
};
type Picker = {
  DocsView: new () => PickerView;
  PickerBuilder: new () => PickerBuilder;
  Feature: { MULTISELECT_ENABLED: string };
};
type GoogleWindow = Window & {
  gapi?: {
    load: (
      name: string,
      options: {
        callback: () => void;
        onerror: () => void;
        timeout: number;
        ontimeout: () => void;
      },
    ) => void;
  };
  google?: { picker?: Picker };
};

let pending: Promise<Picker> | undefined;

function load() {
  if (pending) return pending;
  pending = new Promise<Picker>((resolve, reject) => {
    const google = window as GoogleWindow;
    function failed() {
      reject(new DriveError("drive_picker_unavailable"));
    }
    function initialize() {
      if (!google.gapi) return failed();
      google.gapi.load("picker", {
        callback: () =>
          google.google?.picker ? resolve(google.google.picker) : failed(),
        onerror: failed,
        timeout: 8000,
        ontimeout: failed,
      });
    }
    if (google.gapi) {
      initialize();
    } else {
      const script = document.createElement("script");
      const timeout = window.setTimeout(() => {
        script.remove();
        failed();
      }, 8000);
      script.src = "https://apis.google.com/js/api.js";
      script.async = true;
      script.onload = () => {
        window.clearTimeout(timeout);
        initialize();
      };
      script.onerror = () => {
        window.clearTimeout(timeout);
        script.remove();
        failed();
      };
      document.head.append(script);
    }
  }).catch((error: unknown) => {
    pending = undefined;
    throw error;
  });
  return pending;
}

export async function openPicker(
  token: PickerToken,
  signal: AbortSignal,
): Promise<PickedFile[]> {
  const picker = await load();
  signal.throwIfAborted();
  return new Promise((resolve, reject) => {
    const dialog = new picker.PickerBuilder()
      .setAppId(token.app_id)
      .setDeveloperKey(token.developer_key)
      .setOAuthToken(token.access_token)
      .setOrigin(window.location.origin)
      .setMaxItems(20)
      .addView(
        new picker.DocsView()
          .setIncludeFolders(true)
          .setSelectFolderEnabled(true),
      )
      .enableFeature(picker.Feature.MULTISELECT_ENABLED)
      .setCallback((result) => {
        if (!["cancel", "error", "picked"].includes(result.action)) return;
        cleanup();
        if (result.action === "cancel") resolve([]);
        if (result.action === "error") {
          reject(new DriveError("drive_picker_unavailable"));
          hide();
        }
        if (result.action === "picked") {
          const files =
            result.docs?.flatMap(({ id, resourceKey }) =>
              id
                ? [
                    {
                      id,
                      ...(resourceKey ? { resource_key: resourceKey } : {}),
                    },
                  ]
                : [],
            ) ?? [];
          if (files.length > 20)
            reject(new DriveError("drive_invalid_selection"));
          else resolve(files);
        }
      })
      .build();
    const timeout = window.setTimeout(
      () => {
        cleanup();
        reject(new DriveError("drive_picker_expired"));
        hide();
      },
      Math.min(token.expires_in, 300) * 1000,
    );
    function cleanup() {
      window.clearTimeout(timeout);
      signal.removeEventListener("abort", abort);
    }
    function hide() {
      try {
        dialog.setVisible(false);
      } catch {
        // A provider error may already have closed its dialog.
      }
    }
    function abort() {
      cleanup();
      resolve([]);
      hide();
    }
    signal.addEventListener("abort", abort, { once: true });
    try {
      dialog.setVisible(true);
    } catch {
      cleanup();
      reject(new DriveError("drive_picker_unavailable"));
    }
  });
}
