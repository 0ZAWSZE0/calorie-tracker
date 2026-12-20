import * as Linking from "expo-linking";
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState } from "react-native";
import {
  isSafeHttpUrl,
  shouldPromptForUpdate,
  shouldRunAutoCheck,
  type UpdateCheckResult,
} from "../lib/appUpdates";
import {
  checkForAppUpdates,
  downloadOtaUpdate,
  getAppUpdateMetadata,
  restartToApplyUpdate,
  type AppUpdateMetadata,
} from "../lib/updateChecker";

interface UpdateContextValue {
  metadata: AppUpdateMetadata;
  result: UpdateCheckResult | null;
  checking: boolean;
  downloading: boolean;
  lastCheckedTime: string | null;
  majorPromptResult: Extract<UpdateCheckResult, { status: "releaseAvailable" }> | null;
  checkForUpdates: (options?: { manual?: boolean }) => Promise<void>;
  downloadUpdate: () => Promise<void>;
  restartApp: () => Promise<void>;
  openRelease: (url: string) => Promise<void>;
  dismissMajorPrompt: () => void;
}

const UpdateContext = createContext<UpdateContextValue | null>(null);

const INITIAL_AUTO_CHECK_DELAY_MS = 1500;

export function UpdateProvider({ children }: { children: React.ReactNode }) {
  const metadata = useMemo(() => getAppUpdateMetadata(), []);
  const [result, setResult] = useState<UpdateCheckResult | null>(null);
  const [checking, setChecking] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [lastCheckedTime, setLastCheckedTime] = useState<string | null>(null);
  const [dismissedMajorVersion, setDismissedMajorVersion] = useState<string | null>(null);

  const mountedRef = useRef(true);
  const inFlightRef = useRef(false);
  const lastAutoCheckMsRef = useRef<number | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const checkForUpdates = useCallback(async ({ manual = false } = {}) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (manual) {
      setDismissedMajorVersion(null);
    }
    if (mountedRef.current) {
      setChecking(true);
    }
    try {
      const next = await checkForAppUpdates();
      lastAutoCheckMsRef.current = Date.now();
      if (!mountedRef.current) return;
      setResult(next);
      setLastCheckedTime(new Date().toLocaleTimeString());
    } finally {
      inFlightRef.current = false;
      if (mountedRef.current) {
        setChecking(false);
      }
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      if (shouldRunAutoCheck(lastAutoCheckMsRef.current, Date.now())) {
        void checkForUpdates({ manual: false });
      }
    }, INITIAL_AUTO_CHECK_DELAY_MS);

    const subscription = AppState.addEventListener("change", (nextState) => {
      if (
        nextState === "active" &&
        shouldRunAutoCheck(lastAutoCheckMsRef.current, Date.now())
      ) {
        void checkForUpdates({ manual: false });
      }
    });

    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [checkForUpdates]);

  const downloadUpdate = useCallback(async () => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (mountedRef.current) {
      setDownloading(true);
    }
    try {
      const next = await downloadOtaUpdate();
      if (!mountedRef.current) return;
      setResult(next);
    } finally {
      inFlightRef.current = false;
      if (mountedRef.current) {
        setDownloading(false);
      }
    }
  }, []);

  const restartApp = useCallback(async () => {
    try {
      await restartToApplyUpdate();
    } catch (err) {
      if (!mountedRef.current) return;
      setResult({
        status: "error",
        currentVersion: metadata.currentVersion,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }, [metadata.currentVersion]);

  const openRelease = useCallback(async (url: string) => {
    if (!isSafeHttpUrl(url)) return;
    await Linking.openURL(url);
  }, []);

  const majorPromptResult =
    shouldPromptForUpdate(result) &&
    result?.status === "releaseAvailable" &&
    dismissedMajorVersion !== result.latestVersion
      ? result
      : null;

  const dismissMajorPrompt = useCallback(() => {
    if (result?.status === "releaseAvailable") {
      setDismissedMajorVersion(result.latestVersion);
    }
  }, [result]);

  const value = useMemo<UpdateContextValue>(
    () => ({
      metadata,
      result,
      checking,
      downloading,
      lastCheckedTime,
      majorPromptResult,
      checkForUpdates,
      downloadUpdate,
      restartApp,
      openRelease,
      dismissMajorPrompt,
    }),
    [
      metadata,
      result,
      checking,
      downloading,
      lastCheckedTime,
      majorPromptResult,
      checkForUpdates,
      downloadUpdate,
      restartApp,
      openRelease,
      dismissMajorPrompt,
    ]
  );

  return <UpdateContext.Provider value={value}>{children}</UpdateContext.Provider>;
}

export function useAppUpdates(): UpdateContextValue {
  const ctx = useContext(UpdateContext);
  if (!ctx) {
    throw new Error("useAppUpdates must be used within UpdateProvider");
  }
  return ctx;
}
