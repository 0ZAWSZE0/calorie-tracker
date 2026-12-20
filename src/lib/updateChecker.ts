import Constants from "expo-constants";
import * as Updates from "expo-updates";
import { Platform } from "react-native";
import { checkRemoteVersion, type UpdateCheckResult } from "./appUpdates";

export interface AppUpdateMetadata {
  currentVersion: string;
  platform: string;
  otaEnabled: boolean;
  channel: string | null;
  runtimeVersion: string | null;
  updateId: string | null;
  manifestUrl?: string;
}

export function getAppUpdateMetadata(): AppUpdateMetadata {
  const currentVersion = Constants.expoConfig?.version ?? "1.0.0";
  const manifestUrl = process.env.EXPO_PUBLIC_UPDATE_MANIFEST_URL?.trim() || undefined;
  const otaEnabled = Platform.OS !== "web" && !__DEV__ && Updates.isEnabled;

  return {
    currentVersion,
    platform: Platform.OS,
    otaEnabled,
    channel: otaEnabled ? Updates.channel : null,
    runtimeVersion: otaEnabled ? Updates.runtimeVersion : null,
    updateId: otaEnabled ? Updates.updateId : null,
    manifestUrl,
  };
}

export async function checkForAppUpdates(): Promise<UpdateCheckResult> {
  const meta = getAppUpdateMetadata();

  if (meta.otaEnabled) {
    try {
      const otaCheck = await Updates.checkForUpdateAsync();
      if (otaCheck.isAvailable) {
        return {
          status: "otaAvailable",
          currentVersion: meta.currentVersion,
          manifestId: otaCheck.manifest?.id,
        };
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      return {
        status: "error",
        currentVersion: meta.currentVersion,
        message,
      };
    }

    const releaseCheck = await checkRemoteVersion({
      currentVersion: meta.currentVersion,
      manifestUrl: meta.manifestUrl,
    });
    if (releaseCheck.status === "releaseAvailable") {
      return releaseCheck;
    }

    return {
      status: "upToDate",
      source: "ota",
      currentVersion: meta.currentVersion,
    };
  }

  return checkRemoteVersion({
    currentVersion: meta.currentVersion,
    manifestUrl: meta.manifestUrl,
  });
}

export async function downloadOtaUpdate(): Promise<UpdateCheckResult> {
  const meta = getAppUpdateMetadata();
  if (!meta.otaEnabled) {
    return {
      status: "error",
      currentVersion: meta.currentVersion,
      message: "OTA updates are not enabled in this build.",
    };
  }

  try {
    const fetchResult = await Updates.fetchUpdateAsync();
    if (fetchResult.isNew) {
      return {
        status: "otaReady",
        currentVersion: meta.currentVersion,
        manifestId: fetchResult.manifest?.id,
      };
    }
    return {
      status: "upToDate",
      source: "ota",
      currentVersion: meta.currentVersion,
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return {
      status: "error",
      currentVersion: meta.currentVersion,
      message,
    };
  }
}

export async function restartToApplyUpdate(): Promise<void> {
  await Updates.reloadAsync();
}
