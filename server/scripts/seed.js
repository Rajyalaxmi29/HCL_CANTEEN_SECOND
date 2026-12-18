import "dotenv/config";
import mongoose from "mongoose";
import { connectToMongoDB } from "../db.js";
import { CanteenItem } from "../models/CanteenItem.js";
import { Order } from "../models/Order.js";
import { AuditLog } from "../models/AuditLog.js";
import { IdempotencyKey } from "../models/IdempotencyKey.js";
import { Coupon } from "../models/Coupon.js";
import { ensureDefaultCoupons } from "../canteenCore.js";

async function runSeed() {
  await connectToMongoDB();
  if (mongoose.connection.readyState !== 1) {
    console.error("Cannot seed: MongoDB is not connected.");
    process.exit(1);
  }

  await CanteenItem.syncIndexes();
  await Order.syncIndexes();
  await Coupon.syncIndexes();
  await AuditLog.syncIndexes();
  await IdempotencyKey.syncIndexes();

  await CanteenItem.deleteMany({ ownerEmail: "" });
  await Order.deleteMany({ ownerEmail: "system" });
  await AuditLog.deleteMany({});
  await IdempotencyKey.deleteMany({});
  await ensureDefaultCoupons();

  console.log("Database seeded with coupon HCL10. Customer static preview items remain UI-only.");
  await mongoose.disconnect();
}

void runSeed();
