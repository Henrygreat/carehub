import * as LocalAuthentication from "expo-local-authentication";

export async function promptBiometricUnlock(): Promise<boolean> {
  try {
    const hasHardware = await LocalAuthentication.hasHardwareAsync();
    const isEnrolled = await LocalAuthentication.isEnrolledAsync();
    if (!hasHardware || !isEnrolled) return true;

    const result = await LocalAuthentication.authenticateAsync({
      promptMessage: "Unlock EnCare Carer",
      fallbackLabel: "Use passcode",
      disableDeviceFallback: false,
    });
    return result.success;
  } catch {
    return true;
  }
}
