import { canonicalMaterialKey } from "./material-canonical";

export type Material = {role:string; item:string; variant:string};
export type Pattern = {
  id:string;
  name:string;
  collection:string;
  category:string;
  summary:string;
  source:string;
  size:string;
  colors:string[];
  materials:Material[];
  steps:string[];
  tyer?:string;
  credit?:string;
  custom?:boolean;
};

export const materialKey = canonicalMaterialKey;
