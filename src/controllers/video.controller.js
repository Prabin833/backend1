import mongoose from "mongoose";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { Video } from "../models/video.model.js";
import { User } from "../models/user.model.js";
import { uploadOnCloudinary } from "../utils/cloudinary.js";

const ownerFields = "username fullName avatar";

const publishVideo = asyncHandler(async (req, res) => {
  const { title, description } = req.body;
  if (!title?.trim() || !description?.trim())
    throw new ApiError(400, "Title and description are required");

  const videoPath = req.files?.videoFile?.[0]?.path;
  const thumbPath = req.files?.thumbnail?.[0]?.path;
  if (!videoPath || !thumbPath)
    throw new ApiError(400, "Video file and thumbnail are required");

  const videoFile = await uploadOnCloudinary(videoPath);
  const thumbnail = await uploadOnCloudinary(thumbPath);
  if (!videoFile || !thumbnail) throw new ApiError(500, "Upload failed");

  const video = await Video.create({
    title,
    description,
    videoFile: videoFile.url,
    thumbnail: thumbnail.url,
    duration: videoFile.duration,
    owner: req.user._id,
  });
  return res.status(201).json(new ApiResponse(201, video, "Video published"));
});

const getAllVideos = asyncHandler(async (req, res) => {
  const filter = { isPublished: true };

  if (req.query.owner && mongoose.isValidObjectId(req.query.owner)) {
    filter.owner = req.query.owner;
  }

  const videos = await Video.find(filter)
    .sort({ createdAt: -1 })
    .populate("owner", ownerFields);

  return res.status(200).json(new ApiResponse(200, videos, "Videos fetched"));
});

const getVideoById = asyncHandler(async (req, res) => {
  const { videoId } = req.params;
  if (!mongoose.isValidObjectId(videoId))
    throw new ApiError(400, "Invalid video id");

  const video = await Video.findByIdAndUpdate(
    videoId,
    { $inc: { views: 1 } },
    { new: true }
  ).populate("owner", ownerFields);
  if (!video) throw new ApiError(404, "Video not found");

  await User.findByIdAndUpdate(req.user._id, {
    $addToSet: { watchHistory: video._id },
  });
  return res.status(200).json(new ApiResponse(200, video, "Video fetched"));
});

const deleteVideo = asyncHandler(async (req, res) => {
  const { videoId } = req.params;
  if (!mongoose.isValidObjectId(videoId))
    throw new ApiError(400, "Invalid video id");
  const video = await Video.findById(videoId);
  if (!video) throw new ApiError(404, "Video not found");
  if (String(video.owner) !== String(req.user._id))
    throw new ApiError(403, "You can only delete your own videos");
  await video.deleteOne();
  return res.status(200).json(new ApiResponse(200, {}, "Video deleted"));
});

export { publishVideo, getAllVideos, getVideoById, deleteVideo };
