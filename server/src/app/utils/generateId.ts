import { ObjectId } from "bson";

export const generateId = () => {
  return new ObjectId().toHexString();
};
