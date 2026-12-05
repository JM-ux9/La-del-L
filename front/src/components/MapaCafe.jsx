import { useState, useEffect } from "react";
import L from "leaflet";
import { MapContainer, TileLayer, Marker, Popup } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import "./MapaCafe.css";
import { translate, translateError } from "../i18n/messages.js";

const cafeIcon = L.icon({
  iconUrl: "/images/marker-icon.png",
  shadowUrl: "/images/marker-shadow.png",
  iconSize: [25, 41],
  iconAnchor: [12, 41],
  popupAnchor: [1, -34],
  shadowSize: [41, 41]
});

export default function MapaCafe({ locale = "es" }) {
  const [coords, setCoords] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    const fetchCoords = async () => {
      try {
        const response = await fetch(
          "https://nominatim.openstreetmap.org/lookup?osm_ids=N11189581181&format=json"
        );
        if (!response.ok) throw new Error("Error al consultar la API de Nominatim");
        const data = await response.json();
        if (data && data.length > 0) {
          setCoords({
            lat: parseFloat(data[0].lat),
            lon: parseFloat(data[0].lon),
          });
        } else {
          setError(translate(locale, "mapCoordinatesError"));
        }
      } catch (err) {
        setError(translateError(err.message, locale));
      } finally {
        setLoading(false);
      }
    };

    fetchCoords();
  }, [locale]);

  if (loading) {
    return <div className="mapa-cafe">{translate(locale, "mapLoading")}</div>;
  }

  if (error || !coords) {
    return <div className="mapa-cafe">{error || translate(locale, "mapUnavailable")}</div>;
  }

  return (
    <MapContainer
      center={[coords.lat, coords.lon]}
      zoom={16}
      className="mapa-cafe"
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <Marker position={[coords.lat, coords.lon]} icon={cafeIcon}>
        <Popup>Café del L</Popup>
      </Marker>
    </MapContainer>
  );
}
