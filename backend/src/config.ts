import "dotenv/config";


export const CONFIG = {
PORT: Number(process.env.PORT ?? 3000),
JWT_SECRET: process.env.JWT_SECRET || "change_me",
JWT_EXPIRES_IN: process.env.JWT_EXPIRES_IN || "7d",
};