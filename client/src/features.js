/**
 * Feature flags. Set a flag to true to show that part of the app again.
 * rulesTab: the "Rules" tab. Its page and route stay in the code; the Guideline & FAQ on Home replaces it for now.
 * registrationCancel: the Cancel button on the registration history (API and confirm dialog stay in place).
 */
export const features = Object.freeze({
  rulesTab: false,
  registrationCancel: false,
});
