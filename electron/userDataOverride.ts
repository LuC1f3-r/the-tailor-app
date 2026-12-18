import { app } from "electron";

// Imported first by main.ts, before the database module opens darzi.db: lets tests run the
// built/installed app on a throwaway folder (DARZI_USER_DATA=/tmp/x) instead of the shop's data.
if (process.env.DARZI_USER_DATA) app.setPath("userData", process.env.DARZI_USER_DATA);
