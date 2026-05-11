import arcjet, { shield, detectBot, fixedWindow } from "@arcjet/next";

export { shield, detectBot, fixedWindow };

export default arcjet({
  key: process.env.ARCJET_KEY!,
  rules: [shield({ mode: "LIVE" })],
});
