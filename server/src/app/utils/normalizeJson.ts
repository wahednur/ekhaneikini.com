import { Prisma } from "@prisma/client";

const normalizeJson = (value?: Prisma.JsonValue) => {
  if (value === undefined) return undefined;
  if (value === null) return Prisma.JsonNull;
  return value as Prisma.InputJsonValue;
};

export default normalizeJson;
