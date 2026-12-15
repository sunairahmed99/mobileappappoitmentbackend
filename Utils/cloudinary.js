import { v2 as cloudinary } from 'cloudinary';
import dotenv from 'dotenv';
dotenv.config();

cloudinary.config({
  cloud_name: process.env.cloudinaryname,
  api_key:    process.env.cloudinarykey,
  api_secret: process.env.cloudinarysecret,
});

export default cloudinary;
