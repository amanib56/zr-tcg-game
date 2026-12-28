import type { ClassDefinition } from "../types";
import encoder from "./encoder";
import infuser from "./infuser";
import savant from "./savant";
import shaper from "./shaper";
import summoner from "./summoner";

export const CLASS_DEFINITIONS: ClassDefinition[] = [savant, summoner, shaper, infuser, encoder];
