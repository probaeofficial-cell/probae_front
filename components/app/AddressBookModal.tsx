"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Building2, Check, Home, LocateFixed, MapPin, Users, X } from "lucide-react";
import { customerEndpoints } from "@/lib/customerApiService";
import { triggerHaptic } from "@/lib/haptics";

export interface SavedLocationItem {
  id: string;
  label: string;
  address_line: string;
  city?: string;
  zone?: string;
  pincode?: string;
  full_address?: string;
  latitude?: number | null;
  longitude?: number | null;
  is_default?: boolean;
}

const PRESET_TYPES = [
  { id: "Home", Icon: Home },
  { id: "Office", Icon: Building2 },
  { id: "Friends & Family", Icon: Users },
  { id: "Others", Icon: MapPin },
];

interface AddressBookModalProps {
  isOpen: boolean;
  onClose: () => void;
  token: string | null;
  initialLocation?: SavedLocationItem | null;
  onSaved: (saved: SavedLocationItem, allLocations: SavedLocationItem[]) => void;
}

export function AddressBookModal({
  isOpen,
  onClose,
  token,
  initialLocation,
  onSaved,
}: AddressBookModalProps) {
  const [selectedType, setSelectedType] = useState<string>("Home");
  const [customType, setCustomType] = useState<string>("");
  const [addressLine, setAddressLine] = useState("");
  const [city, setCity] = useState("");
  const [zone, setZone] = useState("");
  const [pincode, setPincode] = useState("");
  const [latitude, setLatitude] = useState<number | null>(null);
  const [longitude, setLongitude] = useState<number | null>(null);
  const [isDefault, setIsDefault] = useState(false);
  const [locating, setLocating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;
    setError("");
    if (initialLocation) {
      const lbl = initialLocation.label || "Home";
      const isPreset = PRESET_TYPES.some((p) => p.id === lbl && p.id !== "Others");
      if (isPreset) {
        setSelectedType(lbl);
        setCustomType("");
      } else {
        setSelectedType("Others");
        setCustomType(lbl === "Others" ? "" : lbl);
      }
      setAddressLine(initialLocation.address_line || initialLocation.full_address || "");
      setCity(initialLocation.city || "");
      setZone(initialLocation.zone || "");
      setPincode(initialLocation.pincode || "");
      setLatitude(
        initialLocation.latitude != null ? Number(initialLocation.latitude) : null
      );
      setLongitude(
        initialLocation.longitude != null ? Number(initialLocation.longitude) : null
      );
      setIsDefault(Boolean(initialLocation.is_default));
    } else {
      setSelectedType("Home");
      setCustomType("");
      setAddressLine("");
      setCity("");
      setZone("");
      setPincode("");
      setLatitude(null);
      setLongitude(null);
      setIsDefault(false);
    }
  }, [isOpen, initialLocation]);

  const handleUseCurrentLocation = () => {
    if (!navigator.geolocation) {
      setError("Geolocation is not supported in this browser.");
      return;
    }
    setLocating(true);
    setError("");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLatitude(Number(pos.coords.latitude.toFixed(6)));
        setLongitude(Number(pos.coords.longitude.toFixed(6)));
        setLocating(false);
        triggerHaptic("success");
      },
      () => {
        setLocating(false);
        setError("Could not access GPS location. You can still save the address without pinning.");
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) return;
    if (!addressLine.trim()) {
      setError("Please enter your house/flat/street address.");
      return;
    }
    const finalLabel =
      selectedType === "Others" && customType.trim() ? customType.trim() : selectedType;

    setSaving(true);
    setError("");
    try {
      const res = await customerEndpoints.saveCustomerLocation(
        {
          id: initialLocation?.id && initialLocation.id !== "default" ? initialLocation.id : undefined,
          label: finalLabel,
          address_line: addressLine.trim(),
          city: city.trim(),
          zone: zone.trim(),
          pincode: pincode.trim(),
          latitude,
          longitude,
          is_default: isDefault,
        },
        token
      );
      if (res?.success && res.location) {
        triggerHaptic("success");
        onSaved(res.location, res.locations || []);
        onClose();
      } else {
        setError("Could not save address. Please try again.");
      }
    } catch (err: any) {
      setError(err?.message || "Failed to save address.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-[130] bg-black/50 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <motion.div
            initial={{ opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.97 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-md bg-white rounded-t-[28px] sm:rounded-[28px] shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="bg-[#6C0EAD] text-white px-5 py-4 flex items-center justify-between">
              <div>
                <h3 className="text-base font-black">
                  {initialLocation ? "Edit Saved Address" : "Add New Address"}
                </h3>
                <p className="text-[11px] text-white/80">
                  Save multiple addresses under Home, Office, or custom labels
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="w-8 h-8 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-5 space-y-3.5 overflow-y-auto">
              {/* Instamart-style Current Location Card */}
              <div className="rounded-2xl border border-purple-100 bg-purple-50/60 p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-extrabold text-[#6C0EAD] flex items-center gap-1.5">
                    <LocateFixed className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {latitude != null && longitude != null
                        ? "Current Location Pinned"
                        : "Use Current Location (Optional)"}
                    </span>
                  </p>
                  <p className="text-[10px] text-neutral-500 mt-0.5 truncate">
                    {latitude != null && longitude != null
                      ? `GPS: ${latitude.toFixed(4)}, ${longitude.toFixed(4)} • Used for delivery fee`
                      : "Optional: pin GPS coordinates to calculate delivery cost"}
                  </p>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  {latitude != null && longitude != null && (
                    <button
                      type="button"
                      onClick={() => {
                        setLatitude(null);
                        setLongitude(null);
                      }}
                      className="px-2 py-1.5 rounded-lg text-[10px] font-bold text-neutral-500 hover:text-red-600 cursor-pointer"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleUseCurrentLocation}
                    disabled={locating}
                    className="px-3 py-1.5 rounded-xl bg-[#6C0EAD] hover:bg-[#580B8E] text-white text-[11px] font-extrabold cursor-pointer transition disabled:opacity-60"
                  >
                    {locating ? "Pinning..." : latitude != null ? "Re-pin" : "Pin GPS"}
                  </button>
                </div>
              </div>

              {/* Address Type Selector */}
              <div>
                <label className="block text-[11px] font-extrabold text-neutral-700 mb-1.5">
                  Save Address As
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {PRESET_TYPES.map(({ id, Icon }) => {
                    const active = selectedType === id;
                    return (
                      <button
                        key={id}
                        type="button"
                        onClick={() => setSelectedType(id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer transition ${
                          active
                            ? "bg-[#6C0EAD] text-white border-[#6C0EAD]"
                            : "bg-white text-neutral-700 border-gray-200 hover:border-purple-300"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{id}</span>
                      </button>
                    );
                  })}
                </div>
                {selectedType === "Others" && (
                  <input
                    type="text"
                    value={customType}
                    onChange={(e) => setCustomType(e.target.value)}
                    placeholder="Custom label (e.g. Gym, Hostel, Parents)"
                    className="mt-2 w-full rounded-xl border border-gray-200 px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#6C0EAD]"
                  />
                )}
              </div>

              {/* Address Fields */}
              <div>
                <label className="block text-[11px] font-extrabold text-neutral-700 mb-1">
                  House / Flat / Street Address *
                </label>
                <textarea
                  rows={2}
                  value={addressLine}
                  onChange={(e) => setAddressLine(e.target.value)}
                  placeholder="House no., building, street, landmark"
                  className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#6C0EAD] resize-none"
                />
              </div>

              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  placeholder="City"
                  className="rounded-xl border border-gray-200 px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#6C0EAD]"
                />
                <input
                  type="text"
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                  placeholder="Area / Zone"
                  className="rounded-xl border border-gray-200 px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#6C0EAD]"
                />
                <input
                  type="text"
                  value={pincode}
                  onChange={(e) => setPincode(e.target.value)}
                  placeholder="Pincode"
                  className="rounded-xl border border-gray-200 px-3 py-2 text-xs font-semibold focus:outline-none focus:border-[#6C0EAD]"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isDefault}
                  onChange={(e) => setIsDefault(e.target.checked)}
                  className="accent-[#41A64E] w-4 h-4 rounded"
                />
                <span>Set as default delivery address</span>
              </label>

              {error && (
                <p className="text-xs font-bold text-red-600 bg-red-50 rounded-xl px-3 py-2">
                  {error}
                </p>
              )}

              <button
                type="submit"
                disabled={saving}
                className="w-full py-3 rounded-2xl bg-[#41A64E] hover:bg-[#379243] text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-md cursor-pointer transition disabled:opacity-60"
              >
                <Check className="w-4 h-4" />
                <span>{saving ? "Saving Address..." : "Save Address"}</span>
              </button>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
