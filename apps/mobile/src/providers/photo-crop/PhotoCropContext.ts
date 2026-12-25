import { createContext } from 'react';

// A picture to crop: its file and its size in pixels, as the image picker gives them.
export type CropPhoto = { uri: string; width: number; height: number };

export type PhotoCropValue = {
  // `pathname` is the crop step of the sheet it is opened from (`/new-contact/crop-photo`).
  openPhotoCrop: (photo: CropPhoto, pathname: string) => Promise<string | null>;
  finishPhotoCrop: (uri: string | null) => void;
};

const PhotoCropContext = createContext<PhotoCropValue | null>(null);

export default PhotoCropContext;
