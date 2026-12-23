import type { Catalog } from "../schema";
import { backends } from "./backends";
import { clients } from "./clients";
import { dataServices } from "./data";
import { services } from "./services";

/** The starting knowledge base. The API copies it into the database, where administrators keep it current. */
export const seedCatalog: Catalog = [...clients, ...backends, ...dataServices, ...services];
export { NEED_TAGS } from "./needs";
