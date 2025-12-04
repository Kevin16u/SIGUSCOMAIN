import floor__9999 from "./indoor-map/floor--9999.json";
import floor1 from "./indoor-map/floor-1.json";
import floor2 from "./indoor-map/floor-2.json";
import floor3 from "./indoor-map/floor-3.json";

export default {
  type: "FeatureCollection",
  features: [
    ...floor__9999.features,
    ...floor1.features,
    ...floor2.features,
    ...floor3.features
  ]
};