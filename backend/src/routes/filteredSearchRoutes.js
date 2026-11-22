import express from "express";
import { filteredSearch } from "../controllers/filteredSearchController.js";

const router = express.Router();
router.get("/", filteredSearch);

export default router;
