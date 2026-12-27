import mongoose from "mongoose";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { Subscription } from "../models/subscription.model.js";
import { User } from "../models/user.model.js";

const toggleSubscription = asyncHandler(async (req, res) => {
  const { channelId } = req.params;
  if (!mongoose.isValidObjectId(channelId)) throw new ApiError(400, "Invalid channel id");
  if (String(channelId) === String(req.user._id))
    throw new ApiError(400, "You cannot subscribe to yourself");
  if (!(await User.exists({ _id: channelId }))) throw new ApiError(404, "Channel not found");

  const existing = await Subscription.findOneAndDelete({
    subscriber: req.user._id,
    channel: channelId,
  });
  if (existing)
    return res.status(200).json(new ApiResponse(200, { subscribed: false }, "Unsubscribed"));

  await Subscription.create({ subscriber: req.user._id, channel: channelId });
  return res.status(201).json(new ApiResponse(201, { subscribed: true }, "Subscribed"));
});

export { toggleSubscription };