import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import api from "../api/axios";
import { formatPKR, formatPrice } from "../utils/currency";

const propertyTypes = ["Flat", "Apartment", "Bungalow", "House", "Villa", "Plot"];

export default function Valuation() {
  const [params] = useSearchParams();
  const [form, setForm] = useState(() => ({
    city: params.get("city") || "",
    listingType: params.get("listingType") === "Rent" ? "Rent" : "Sale",
    propertyType: propertyTypes.includes(params.get("propertyType")) ? params.get("propertyType") : "House",
    areaSqft: params.get("areaSqft") || "",
    referenceRate: "",
  }));
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const update = (key) => (event) => setForm({ ...form, [key]: event.target.value });

  const calculate = async (event) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const { data } = await api.post("/assistant/valuation", { ...form, excludeProperty: params.get("property") });
      setResult({ ...data, listingType: form.listingType });
    } catch (error) {
      setError(error.response?.data?.message || "Could not estimate a price.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-5xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-extrabold">AI Property Valuation</h1>
      <p className="mt-2 mb-6 text-sm text-gray-600">Estimate a sale price or monthly rent in PKR using comparable NestFind listings.</p>
      <div className="grid md:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)] gap-5">
        <form onSubmit={calculate} className="card p-6 space-y-4 self-start">
          <fieldset disabled={loading} className="space-y-4">
            <label className="label">City<input className="input mt-1" required maxLength={100} value={form.city} onChange={update("city")} /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="label">Listing type
                <select className="input mt-1" value={form.listingType} onChange={update("listingType")}>
                  <option value="Sale">Sale</option><option value="Rent">Monthly rent</option>
                </select>
              </label>
              <label className="label">Property type
                <select className="input mt-1" value={form.propertyType} onChange={update("propertyType")}>
                  {propertyTypes.map((type) => <option key={type}>{type}</option>)}
                </select>
              </label>
            </div>
            <label className="label">Area (sq ft)
              <input className="input mt-1" required type="number" min="1" max="1000000" step="any" value={form.areaSqft} onChange={update("areaSqft")} />
            </label>
            <label className="label">{form.listingType === "Rent" ? "Reference rate (PKR / sq ft / month)" : "Reference rate (PKR / sq ft)"}
              <input className="input mt-1" type="number" min="0.01" max="100000000" step="any" placeholder="Optional" value={form.referenceRate} onChange={update("referenceRate")} />
              <span className="block mt-1 text-xs font-normal text-gray-500">Used if no similar listings are available.</span>
            </label>
          </fieldset>
          <button className="btn-primary w-full" disabled={loading}>{loading ? "Estimating…" : "Estimate price"}</button>
        </form>
        <section className="card p-6 self-start" aria-live="polite">
          {error && <p className="text-red-700">{error}</p>}
          {loading && <p className="text-gray-600">Checking comparable listings…</p>}
          {!result && !error && !loading && <p className="text-gray-600">Enter property details to see an estimate.</p>}
          {result?.estimate === null && <p className="text-gray-700">No comparable listings found. Enter a reference rate per square foot or try a different city or property type.</p>}
          {result?.estimate != null && (
            <>
              <h2 className="text-sm text-gray-600">Estimated {result.listingType === "Rent" ? "monthly rent" : "sale price"}</h2>
              <p className="text-3xl font-extrabold text-brand-700 mt-1">{formatPKR(result.estimate)}</p>
              {result.range && <p className="mt-2 text-sm">Comparable range {formatPKR(result.range[0])} – {formatPKR(result.range[1])}</p>}
              <p className="mt-3 text-sm text-gray-700">
                {result.source === "reference"
                  ? "Calculated from your reference rate."
                  : `Based on ${result.comparableCount} comparable asking ${result.comparableCount === 1 ? "price" : "prices"}. Asking prices can differ from final deals.`}
              </p>
              {result.comparableCount === 1 && <p className="mt-1 text-sm text-amber-700">Limited data. This estimate uses one listing.</p>}
              {result.explanation && <p className="mt-4 bg-brand-50 rounded-lg p-3 text-sm">AI explanation: {result.explanation}</p>}
              {result.comparables.length > 0 && (
                <div className="mt-5">
                  <h3 className="font-semibold mb-2">Comparable listings</h3>
                  <ul className="divide-y">
                    {result.comparables.map((property) => (
                      <li key={property._id} className="py-2 text-sm">
                        <Link to={`/property/${property._id}`} className="font-medium text-brand-700 hover:underline">{property.title}</Link>
                        <p className="text-gray-600">{property.areaSqft} sq ft · {formatPrice(property.price, result.listingType)}</p>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}
        </section>
      </div>
    </div>
  );
}
