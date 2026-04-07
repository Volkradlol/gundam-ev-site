import { useEffect, useMemo, useRef, useState } from "react";

function parseCSVLine(line) {
  const result = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const char = line[i];
    const nextChar = line[i + 1];

    if (char === '"') {
      if (inQuotes && nextChar === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === "," && !inQuotes) {
      result.push(current);
      current = "";
    } else {
      current += char;
    }
  }

  result.push(current);
  return result.map((x) => x.trim());
}

function parseCSV(text) {
  const cleaned = text.replace(/\r/g, "").trim();
  const lines = cleaned.split("\n").filter(Boolean);
  if (!lines.length) return [];

  const headers = parseCSVLine(lines[0]).map((h) =>
    h.replace(/^\uFEFF/, "").trim()
  );

  return lines.slice(1).map((line) => {
    const values = parseCSVLine(line);
    const row = {};

    headers.forEach((header, index) => {
      row[header] = (values[index] || "").trim();
    });

    return row;
  });
}

function normalizeCardNumber(value) {
  return (value || "").trim().toUpperCase();
}

function formatDateTime(value) {
  try {
    return new Date(value).toLocaleString();
  } catch {
    return "Unknown";
  }
}

function escapeCSVValue(value) {
  const stringValue = value == null ? "" : String(value);
  if (
    stringValue.includes(",") ||
    stringValue.includes('"') ||
    stringValue.includes("\n")
  ) {
    return `"${stringValue.replace(/"/g, '""')}"`;
  }
  return stringValue;
}

function convertRowsToCSV(rows) {
  if (!rows.length) return "";

  const headers = Object.keys(rows[0]);
  const lines = [
    headers.map(escapeCSVValue).join(","),
    ...rows.map((row) =>
      headers.map((header) => escapeCSVValue(row[header])).join(",")
    ),
  ];

  return lines.join("\n");
}

function formatCurrency(value) {
  return `$${Number(value || 0).toFixed(2)}`;
}

const THEME = {
  bg: "#020617",
  bgSecondary: "#0f172a",
  bgTertiary: "#111827",
  panel: "rgba(15, 23, 42, 0.78)",
  panelStrong: "rgba(15, 23, 42, 0.92)",
  panelSoft: "rgba(30, 41, 59, 0.68)",
  panelMuted: "rgba(15, 23, 42, 0.55)",
  border: "rgba(148, 163, 184, 0.18)",
  borderStrong: "rgba(148, 163, 184, 0.28)",
  text: "#f8fafc",
  textSoft: "#cbd5e1",
  textMuted: "#94a3b8",
  accent: "#38bdf8",
  accentDark: "#0ea5e9",
  success: "#22c55e",
  warning: "#f59e0b",
  danger: "#ef4444",
  purple: "#8b5cf6",
  gold: "#fbbf24",
};

const SIFT_OPTIONS = [0, 0.25, 1, 3];

const getThresholdLabel = (value) => {
  if (value === 0) return "All Cards";
  return `$${value.toFixed(2)}+`;
};

const getDeckAccent = (deckId) => {
  const accents = {
    ST01: "#3b82f6",
    ST02: "#f59e0b",
    ST03: "#ef4444",
    ST04: "#ec4899",
    ST05: "#8b5cf6",
    ST06: "#22c55e",
    ST07: "#06b6d4",
    ST08: "#eab308",
    ST09: "#f97316",
  };

  return accents[deckId] || "#64748b";
};

const getRoiColor = (roi) => {
  if (roi >= 100) return "#22c55e";
  if (roi >= 50) return "#f59e0b";
  if (roi > 0) return "#f97316";
  return "#ef4444";
};

const getProfitColor = (profit) => {
  if (profit > 0) return "#22c55e";
  if (profit < 0) return "#ef4444";
  return "#f59e0b";
};

const getVerdictStyles = (verdict) => {
  if (verdict === "Strong Buy") {
    return {
      background: "rgba(34, 197, 94, 0.16)",
      color: "#4ade80",
      border: "1px solid rgba(34, 197, 94, 0.32)",
    };
  }

  if (verdict === "Maybe") {
    return {
      background: "rgba(245, 158, 11, 0.16)",
      color: "#fbbf24",
      border: "1px solid rgba(245, 158, 11, 0.32)",
    };
  }

  return {
    background: "rgba(239, 68, 68, 0.16)",
    color: "#f87171",
    border: "1px solid rgba(239, 68, 68, 0.32)",
  };
};

const getBreakRecommendation = ({
  buyPrice,
  siftedEV,
  siftedProfit,
  siftedRoi,
  cardsAboveThreshold,
}) => {
  const enoughCardsToMatter = cardsAboveThreshold >= 3;
  const strongValue =
    siftedEV >= buyPrice * 1.2 && siftedProfit > 0 && siftedRoi >= 20;

  if (strongValue && enoughCardsToMatter) {
    return "Break for Singles";
  }

  if (siftedEV >= buyPrice && siftedProfit >= 0) {
    return "Borderline";
  }

  return "Keep Sealed / Pass";
};

const getBreakRecommendationStyles = (recommendation) => {
  if (recommendation === "Break for Singles") {
    return {
      background: "rgba(34, 197, 94, 0.16)",
      color: "#4ade80",
      border: "1px solid rgba(34, 197, 94, 0.32)",
    };
  }

  if (recommendation === "Borderline") {
    return {
      background: "rgba(245, 158, 11, 0.16)",
      color: "#fbbf24",
      border: "1px solid rgba(245, 158, 11, 0.32)",
    };
  }

  return {
    background: "rgba(148, 163, 184, 0.14)",
    color: "#cbd5e1",
    border: "1px solid rgba(148, 163, 184, 0.24)",
  };
};

function StatCard({ label, value, valueColor, accent }) {
  return (
    <div
      style={{
        position: "relative",
        overflow: "hidden",
        background:
          "linear-gradient(180deg, rgba(30,41,59,0.75) 0%, rgba(15,23,42,0.88) 100%)",
        border: `1px solid ${THEME.border}`,
        borderRadius: "18px",
        padding: "16px",
        boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03)",
      }}
    >
      <div
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: "3px",
          background: accent || THEME.accent,
          opacity: 0.95,
        }}
      />
      <p
        style={{
          margin: "0 0 8px 0",
          fontSize: "12px",
          letterSpacing: "0.04em",
          textTransform: "uppercase",
          color: THEME.textMuted,
          fontWeight: 700,
        }}
      >
        {label}
      </p>
      <p
        style={{
          margin: 0,
          fontSize: "24px",
          fontWeight: 800,
          color: valueColor || THEME.text,
          letterSpacing: "-0.4px",
        }}
      >
        {value}
      </p>
    </div>
  );
}

export default function App() {
  const [products, setProducts] = useState([]);
  const [buyPrices, setBuyPrices] = useState({});
  const [basePriceRows, setBasePriceRows] = useState([]);
  const [uploadedPriceRows, setUploadedPriceRows] = useState(null);
  const [lastUpdated, setLastUpdated] = useState("Loading...");
  const [priceSource, setPriceSource] = useState("Default site CSV");
  const [isDragOver, setIsDragOver] = useState(false);
  const [selectedDeckId, setSelectedDeckId] = useState(null);
  const [siftThreshold, setSiftThreshold] = useState(0);
  const selectedDeckRef = useRef(null);
  const fileInputRef = useRef(null);

  const STARTER_DECK_MSRP = {
    ST01: 11.99,
    ST02: 11.99,
    ST03: 11.99,
    ST04: 11.99,
    ST05: 15.99,
    ST06: 15.99,
    ST07: 15.99,
    ST08: 15.99,
    ST09: 39.99,
  };

  useEffect(() => {
    async function loadData() {
      const productsResponse = await fetch("/products.csv");
      const pricesResponse = await fetch("/tcg-export.csv");

      const productsText = await productsResponse.text();
      const pricesText = await pricesResponse.text();

      const productRows = parseCSV(productsText);
      const parsedPriceRows = parseCSV(pricesText);

      const lastModifiedHeader = pricesResponse.headers.get("last-modified");

      if (lastModifiedHeader) {
        setLastUpdated(formatDateTime(lastModifiedHeader));
      } else {
        setLastUpdated("Default CSV loaded (server timestamp unavailable)");
      }

      setPriceSource("Default site CSV");
      setBasePriceRows(parsedPriceRows);

      const groupedProducts = {};

      productRows.forEach((row) => {
        const productId = row.product_id;
        const cardNumber = normalizeCardNumber(row.card_number);
        const qty = Number(row.qty) || 0;

        if (!groupedProducts[productId]) {
          groupedProducts[productId] = {
            id: row.product_id,
            name: row.product_name,
            defaultBuyPrice: STARTER_DECK_MSRP[row.product_id] ?? 11.99,
            cards: [],
          };
        }

        groupedProducts[productId].cards.push({
          number: cardNumber,
          fallbackName: row.card_name,
          qty,
        });
      });

      const groupedList = Object.values(groupedProducts);
      setProducts(groupedList);

      if (groupedList.length > 0) {
        setSelectedDeckId(groupedList[0].id);
      }
    }

    loadData();
  }, []);

  async function handlePriceFile(file) {
    if (!file) return;

    const text = await file.text();
    const parsedRows = parseCSV(text);

    setUploadedPriceRows(parsedRows);
    setLastUpdated(formatDateTime(file.lastModified));
    setPriceSource(`Uploaded file: ${file.name}`);
  }

  const activePriceRows = uploadedPriceRows || basePriceRows;

  const priceMap = useMemo(() => {
    const map = {};

    activePriceRows.forEach((row) => {
      const cardNumber = normalizeCardNumber(row["Number"]);
      const cardName = (row["Title"] || row["Product Name"] || "").trim();
      const condition = (row["Condition"] || "").trim();
      const rarity = (row["Rarity"] || "").trim();
      const marketPrice = Number(row["TCG Market Price"] || 0);

      if (!cardNumber) return;
      if (!marketPrice || Number.isNaN(marketPrice)) return;
      if (rarity.endsWith("+")) return;

      const isNearMint = condition.includes("Near Mint");
      const existing = map[cardNumber];

      if (!existing) {
        map[cardNumber] = {
          name: cardName || row["Product Name"] || "",
          market: marketPrice,
          isNearMint,
        };
        return;
      }

      if (isNearMint && !existing.isNearMint) {
        map[cardNumber] = {
          name: cardName || row["Product Name"] || "",
          market: marketPrice,
          isNearMint: true,
        };
        return;
      }

      if (isNearMint === existing.isNearMint && marketPrice > existing.market) {
        map[cardNumber] = {
          name: cardName || row["Product Name"] || "",
          market: marketPrice,
          isNearMint,
        };
      }
    });

    return map;
  }, [activePriceRows]);

  const displayProducts = useMemo(() => {
    return products.map((product) => {
      const currentBuyPrice =
        Number(buyPrices[product.id]) || product.defaultBuyPrice || 0;

      const cards = product.cards.map((card) => {
        const priceData = priceMap[card.number] || {
          name: card.fallbackName,
          market: 0,
        };

        const marketPrice = Number(priceData.market) || 0;
        const totalValue = card.qty * marketPrice;
        const includedInSift = marketPrice >= siftThreshold;

        return {
          number: card.number,
          name: priceData.name || card.fallbackName,
          qty: card.qty,
          market: marketPrice,
          totalValue,
          includedInSift,
        };
      });

      const totalEV = cards.reduce((sum, card) => sum + card.totalValue, 0);
      const profit = totalEV - currentBuyPrice;
      const roi = currentBuyPrice ? (profit / currentBuyPrice) * 100 : 0;
      const breakEvenPrice = totalEV;

      const siftedCards = cards.filter((card) => card.includedInSift);
      const siftedEV = siftedCards.reduce((sum, card) => sum + card.totalValue, 0);
      const siftedProfit = siftedEV - currentBuyPrice;
      const siftedRoi = currentBuyPrice ? (siftedProfit / currentBuyPrice) * 100 : 0;
      const siftedBreakEvenPrice = siftedEV;

      const topCards = [...cards]
        .sort((a, b) => b.totalValue - a.totalValue)
        .slice(0, 5);

      const topSiftedCards = [...siftedCards]
        .sort((a, b) => b.totalValue - a.totalValue)
        .slice(0, 5);

      const cardsAboveThreshold = siftedCards.length;
      const totalCardRows = cards.length;

            let verdict = "Pass";
      if (siftedEV >= currentBuyPrice * 1.2) {
        verdict = "Strong Buy";
      } else if (siftedEV >= currentBuyPrice) {
        verdict = "Maybe";
      }

      const breakRecommendation = getBreakRecommendation({
        buyPrice: currentBuyPrice,
        siftedEV,
        siftedProfit,
        siftedRoi,
        cardsAboveThreshold,
      });

            return {
        ...product,
        buyPrice: currentBuyPrice,
        cards,
        totalEV,
        profit,
        roi,
        breakEvenPrice,
        siftedCards,
        siftedEV,
        siftedProfit,
        siftedRoi,
        siftedBreakEvenPrice,
        topCards,
        topSiftedCards,
        cardsAboveThreshold,
        totalCardRows,
        verdict,
        breakRecommendation,
      };
    });
  }, [products, buyPrices, priceMap, siftThreshold]);

  const bestDeck =
    displayProducts.length > 0
      ? [...displayProducts].sort((a, b) => b.siftedRoi - a.siftedRoi)[0]
      : null;

  const selectedDeck =
    displayProducts.find((product) => product.id === selectedDeckId) ||
    displayProducts[0] ||
    null;

  const selectedDeckDownloadRows = useMemo(() => {
    if (!selectedDeck || !activePriceRows.length) return [];

    const matchedRows = [];

    selectedDeck.cards.forEach((deckCard) => {
      const matchingRows = activePriceRows.filter((row) => {
        const cardNumber = normalizeCardNumber(row["Number"]);
        const rarity = (row["Rarity"] || "").trim();
        return cardNumber === deckCard.number && !rarity.endsWith("+");
      });

      if (!matchingRows.length) {
        matchedRows.push({
          "TCGplayer Id": "",
          "Product Line": "Gundam Card Game",
          "Set Name": selectedDeck.name,
          "Product Name": deckCard.name,
          Title: "",
          Number: deckCard.number,
          Rarity: "",
          Condition: "Near Mint",
          "TCG Market Price": "",
          "TCG Direct Low": "",
          "TCG Low Price With Shipping": "",
          "TCG Low Price": "",
          "Total Quantity": deckCard.qty,
          "Add to Quantity": deckCard.qty,
          "TCG Marketplace Price": "",
          "Photo URL": "",
        });
        return;
      }

      let preferredRow = matchingRows[0];

      const nearMintRows = matchingRows.filter((row) =>
        (row["Condition"] || "").includes("Near Mint")
      );

      if (nearMintRows.length) {
        preferredRow = [...nearMintRows].sort(
          (a, b) =>
            Number(b["TCG Market Price"] || 0) -
            Number(a["TCG Market Price"] || 0)
        )[0];
      } else {
        preferredRow = [...matchingRows].sort(
          (a, b) =>
            Number(b["TCG Market Price"] || 0) -
            Number(a["TCG Market Price"] || 0)
        )[0];
      }

      const updatedRow = { ...preferredRow };

      updatedRow["Total Quantity"] = deckCard.qty;
      updatedRow["Add to Quantity"] = deckCard.qty;

      if (!updatedRow["Product Name"]) {
        updatedRow["Product Name"] = deckCard.name;
      }

      if (!updatedRow["Number"]) {
        updatedRow["Number"] = deckCard.number;
      }

      if (!updatedRow["Condition"]) {
        updatedRow["Condition"] = "Near Mint";
      }

      matchedRows.push(updatedRow);
    });

    return matchedRows;
  }, [selectedDeck, activePriceRows]);

  function downloadSelectedDeckCSV() {
    if (!selectedDeck || !selectedDeckDownloadRows.length) return;

    const csv = convertRowsToCSV(selectedDeckDownloadRows);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);

    const link = document.createElement("a");
    link.href = url;
    link.download = `${selectedDeck.id}-${selectedDeck.name
      .replace(/[^a-z0-9]+/gi, "-")
      .replace(/^-+|-+$/g, "")
      .toLowerCase()}-tcgplayer-import.csv`;

    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  const totalDecks = displayProducts.length;
  const strongBuys = displayProducts.filter(
    (product) => product.verdict === "Strong Buy"
  ).length;
  const avgRoi =
    displayProducts.length > 0
      ? displayProducts.reduce((sum, product) => sum + product.siftedRoi, 0) /
        displayProducts.length
      : 0;

  const updateSteps = [
    "Export a fresh pricing CSV from TCGPlayer.",
    "Upload or drag it into the dashboard.",
    "The site instantly recalculates EV and ROI.",
  ];

  const glassPanel = {
    background:
      "linear-gradient(180deg, rgba(15,23,42,0.86) 0%, rgba(15,23,42,0.76) 100%)",
    border: `1px solid ${THEME.border}`,
    borderRadius: "24px",
    boxShadow:
      "0 18px 50px rgba(0, 0, 0, 0.36), inset 0 1px 0 rgba(255,255,255,0.03)",
    backdropFilter: "blur(14px)",
  };

  const innerCard = {
    background:
      "linear-gradient(180deg, rgba(30,41,59,0.72) 0%, rgba(15,23,42,0.82) 100%)",
    border: `1px solid ${THEME.border}`,
    borderRadius: "18px",
    padding: "14px",
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        background: `
          radial-gradient(circle at 0% 0%, rgba(56, 189, 248, 0.18), transparent 24%),
          radial-gradient(circle at 100% 0%, rgba(139, 92, 246, 0.18), transparent 22%),
          radial-gradient(circle at 50% 100%, rgba(34, 197, 94, 0.08), transparent 20%),
          linear-gradient(180deg, ${THEME.bg} 0%, ${THEME.bgSecondary} 55%, ${THEME.bgTertiary} 100%)
        `,
        padding: "24px 20px 40px",
        fontFamily:
          'Inter, Arial, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif',
        color: THEME.text,
      }}
    >
      <div style={{ maxWidth: "1520px", margin: "0 auto" }}>
        <div
          style={{
            ...glassPanel,
            position: "relative",
            overflow: "hidden",
            padding: "24px",
            marginBottom: "18px",
          }}
        >
          <div
            style={{
              position: "absolute",
              inset: 0,
              background:
                "linear-gradient(120deg, rgba(56,189,248,0.08) 0%, transparent 35%, transparent 65%, rgba(139,92,246,0.08) 100%)",
              pointerEvents: "none",
            }}
          />

          <div
            style={{
              position: "relative",
              display: "flex",
              justifyContent: "space-between",
              gap: "18px",
              alignItems: "flex-start",
              flexWrap: "wrap",
            }}
          >
            <div>
  <div
    style={{
      display: "inline-flex",
      alignItems: "center",
      gap: "8px",
      padding: "6px 10px",
      borderRadius: "999px",
      background: "rgba(56, 189, 248, 0.12)",
      border: `1px solid ${THEME.border}`,
      color: THEME.accent,
      fontSize: "11px",
      fontWeight: 800,
      textTransform: "uppercase",
      letterSpacing: "0.08em",
      marginBottom: "14px",
    }}
  >
    Premium EV Tracker
  </div>

  <div
    style={{
      display: "flex",
      alignItems: "center",
      gap: "10px",
      flexWrap: "wrap",
      marginBottom: "10px",
    }}
  >
    <h1
      style={{
        margin: 0,
        fontSize: "38px",
        fontWeight: 900,
        color: THEME.text,
        letterSpacing: "-0.8px",
        lineHeight: 1.05,
      }}
    >
      Gundam Card Game EV Dashboard
    </h1>

    <span
      style={{
        background: "linear-gradient(135deg, #f59e0b, #f97316)",
        color: "#fff",
        fontSize: "11px",
        fontWeight: 800,
        padding: "5px 10px",
        borderRadius: "999px",
        letterSpacing: "0.05em",
      }}
    >
      BETA
    </span>
  </div>

  <p
    style={{
      margin: 0,
      fontSize: "15px",
      lineHeight: 1.65,
      color: THEME.textMuted,
      maxWidth: "720px",
    }}
  >
    Live TCGPlayer-powered EV tracking for starter decks, ROI
    analysis, break-even evaluation, top value drivers, and sifted
    EV in one cleaner premium dashboard.
  </p>
</div>

            <div
              style={{
                minWidth: "240px",
                display: "grid",
                gap: "8px",
                alignSelf: "stretch",
              }}
            >
              <div style={{ ...innerCard, padding: "12px" }}>
                <p
                  style={{
                    margin: "0 0 4px 0",
                    fontSize: "11px",
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    color: THEME.textMuted,
                    fontWeight: 700,
                  }}
                >
                  Data Source
                </p>
                <p
                  style={{
                    margin: 0,
                    fontSize: "13px",
                    color: THEME.textSoft,
                    fontWeight: 700,
                  }}
                >
                  {priceSource}
                </p>
              </div>

              <div style={{ ...innerCard, padding: "12px" }}>
                <p
                  style={{
                    margin: "0 0 4px 0",
                    fontSize: "11px",
                    textTransform: "uppercase",
                    letterSpacing: "0.05em",
                    color: THEME.textMuted,
                    fontWeight: 700,
                  }}
                >
                  Last Updated
                </p>
                <p
                  style={{
                    margin: 0,
                    fontSize: "13px",
                    color: THEME.textSoft,
                    fontWeight: 700,
                  }}
                >
                  {lastUpdated}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            position: "sticky",
            top: "12px",
            zIndex: 20,
            background: "rgba(2, 6, 23, 0.78)",
            backdropFilter: "blur(16px)",
            border: `1px solid ${THEME.borderStrong}`,
            borderRadius: "18px",
            padding: "12px",
            marginBottom: "18px",
            boxShadow: "0 12px 30px rgba(0, 0, 0, 0.38)",
            display: "flex",
            gap: "10px",
            flexWrap: "wrap",
          }}
        >
          <button
            onClick={() => fileInputRef.current?.click()}
            style={{
              background: `linear-gradient(135deg, ${THEME.accent} 0%, ${THEME.accentDark} 100%)`,
              color: "#ffffff",
              border: "none",
              borderRadius: "12px",
              padding: "11px 16px",
              cursor: "pointer",
              fontWeight: 800,
              boxShadow: "0 10px 24px rgba(14, 165, 233, 0.32)",
            }}
          >
            Upload CSV
          </button>

          <button
            onClick={() => {
              setUploadedPriceRows(null);
              setPriceSource("Default site CSV");
              setLastUpdated(
                "Default CSV loaded (refresh page to reload server timestamp)"
              );
            }}
            style={{
              background:
                "linear-gradient(180deg, rgba(30,41,59,0.8) 0%, rgba(15,23,42,0.9) 100%)",
              color: THEME.textSoft,
              border: `1px solid ${THEME.border}`,
              borderRadius: "12px",
              padding: "11px 16px",
              cursor: "pointer",
              fontWeight: 700,
            }}
          >
            Reset CSV
          </button>

          <button
            onClick={() => {
              selectedDeckRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "start",
              });
            }}
            style={{
              background:
                "linear-gradient(180deg, rgba(30,41,59,0.8) 0%, rgba(15,23,42,0.9) 100%)",
              color: THEME.textSoft,
              border: `1px solid ${THEME.border}`,
              borderRadius: "12px",
              padding: "11px 16px",
              cursor: "pointer",
              fontWeight: 700,
            }}
          >
            Jump to Deck
          </button>
        </div>

        <div
          style={{
            ...glassPanel,
            padding: "18px",
            marginBottom: "18px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: "14px",
              alignItems: "center",
              flexWrap: "wrap",
              marginBottom: "14px",
            }}
          >
            <div>
              <h2
                style={{
                  margin: "0 0 4px 0",
                  fontSize: "20px",
                  color: THEME.text,
                  fontWeight: 800,
                  letterSpacing: "-0.3px",
                }}
              >
                Sifted EV Filter
              </h2>
              <p
                style={{
                  margin: 0,
                  color: THEME.textMuted,
                  fontSize: "13px",
                }}
              >
                Only count cards worth at least the selected amount toward
                Sifted EV and Sifted ROI.
              </p>
            </div>

            <div
              style={{
                display: "flex",
                gap: "8px",
                flexWrap: "wrap",
              }}
            >
              {SIFT_OPTIONS.map((option) => {
                const isActive = siftThreshold === option;

                return (
                  <button
                    key={option}
                    onClick={() => setSiftThreshold(option)}
                    style={{
                      padding: "10px 14px",
                      borderRadius: "12px",
                      border: isActive
                        ? `1px solid ${THEME.accent}`
                        : `1px solid ${THEME.borderStrong}`,
                      background: isActive
                        ? "linear-gradient(135deg, rgba(56,189,248,0.22) 0%, rgba(14,165,233,0.14) 100%)"
                        : "linear-gradient(180deg, rgba(30,41,59,0.75) 0%, rgba(15,23,42,0.88) 100%)",
                      color: isActive ? "#7dd3fc" : THEME.textSoft,
                      fontSize: "13px",
                      fontWeight: 800,
                      cursor: "pointer",
                      boxShadow: isActive
                        ? "0 10px 20px rgba(14, 165, 233, 0.14)"
                        : "none",
                    }}
                  >
                    {getThresholdLabel(option)}
                  </button>
                );
              })}
            </div>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "10px",
            }}
          >
            <div style={{ ...innerCard, padding: "12px" }}>
              <span
                style={{
                  color: THEME.textMuted,
                  fontSize: "11px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                Current Threshold
              </span>
              <div
                style={{
                  marginTop: "4px",
                  color: THEME.text,
                  fontSize: "16px",
                  fontWeight: 800,
                }}
              >
                {getThresholdLabel(siftThreshold)}
              </div>
            </div>

            <div style={{ ...innerCard, padding: "12px" }}>
              <span
                style={{
                  color: THEME.textMuted,
                  fontSize: "11px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                Practical View
              </span>
              <div
                style={{
                  marginTop: "4px",
                  color: THEME.textSoft,
                  fontSize: "13px",
                  lineHeight: 1.5,
                }}
              >
                Raw EV stays visible, but the dashboard ranking and verdicts now
                react to your current sift setting.
              </div>
            </div>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: "14px",
            marginBottom: "18px",
          }}
        >
          <StatCard
            label="Tracked Decks"
            value={String(totalDecks)}
            accent={THEME.accent}
          />
          <StatCard
            label="Strong Buys"
            value={String(strongBuys)}
            valueColor="#4ade80"
            accent={THEME.success}
          />
          <StatCard
            label="Average Sifted ROI"
            value={`${avgRoi.toFixed(1)}%`}
            valueColor={getRoiColor(avgRoi)}
            accent={THEME.gold}
          />
          <StatCard
            label="Current Leader"
            value={bestDeck ? bestDeck.id : "--"}
            valueColor="#7dd3fc"
            accent={THEME.purple}
          />
        </div>

        {bestDeck && (
          <div
            style={{
              ...glassPanel,
              position: "relative",
              overflow: "hidden",
              background:
                "linear-gradient(135deg, rgba(34,197,94,0.14) 0%, rgba(15,23,42,0.94) 52%, rgba(56,189,248,0.12) 100%)",
              border: "1px solid rgba(34,197,94,0.34)",
              padding: "22px",
              marginBottom: "18px",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: "-80px",
                right: "-80px",
                width: "200px",
                height: "200px",
                borderRadius: "999px",
                background: "rgba(34,197,94,0.10)",
                filter: "blur(26px)",
                pointerEvents: "none",
              }}
            />
            <div
              style={{
                position: "absolute",
                bottom: "-70px",
                left: "-50px",
                width: "180px",
                height: "180px",
                borderRadius: "999px",
                background: "rgba(56,189,248,0.10)",
                filter: "blur(26px)",
                pointerEvents: "none",
              }}
            />

            <div
              style={{
                position: "relative",
                display: "flex",
                justifyContent: "space-between",
                alignItems: "flex-start",
                gap: "18px",
                flexWrap: "wrap",
              }}
            >
              <div style={{ maxWidth: "760px" }}>
                <p
                  style={{
                    margin: "0 0 8px 0",
                    fontSize: "12px",
                    fontWeight: 800,
                    letterSpacing: "0.08em",
                    textTransform: "uppercase",
                    color: "#4ade80",
                  }}
                >
                  Best Deck Right Now
                </p>
                <h2
                  style={{
                    margin: "0 0 10px 0",
                    fontSize: "30px",
                    fontWeight: 900,
                    color: THEME.text,
                    letterSpacing: "-0.5px",
                  }}
                >
                  {bestDeck.id} - {bestDeck.name}
                </h2>
                <p
                  style={{
                    margin: 0,
                    color: THEME.textMuted,
                    fontSize: "15px",
                    lineHeight: 1.7,
                  }}
                >
                  Highest Sifted ROI based on the current market prices, your
                  entered buy price, and the active threshold of{" "}
                  {getThresholdLabel(siftThreshold)}.
                </p>
              </div>

              <div
                style={{
                  background: "rgba(15,23,42,0.82)",
                  border: "1px solid rgba(34,197,94,0.28)",
                  borderRadius: "999px",
                  padding: "10px 16px",
                  fontWeight: 800,
                  color: "#4ade80",
                  whiteSpace: "nowrap",
                  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.03)",
                }}
              >
                {bestDeck.verdict}
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                gap: "14px",
                marginTop: "18px",
              }}
            >
              <StatCard
                label="Buy Price"
                value={formatCurrency(bestDeck.buyPrice)}
                accent={THEME.textMuted}
              />
              <StatCard
                label="Raw EV"
                value={formatCurrency(bestDeck.totalEV)}
                accent={THEME.accent}
              />
              <StatCard
                label="Sifted EV"
                value={formatCurrency(bestDeck.siftedEV)}
                accent={THEME.accentDark}
              />
              <StatCard
                label="Sifted Profit"
                value={formatCurrency(bestDeck.siftedProfit)}
                valueColor={getProfitColor(bestDeck.siftedProfit)}
                accent={getProfitColor(bestDeck.siftedProfit)}
              />
              <StatCard
                label="Sifted ROI"
                value={`${bestDeck.siftedRoi.toFixed(1)}%`}
                valueColor={getRoiColor(bestDeck.siftedRoi)}
                accent={getRoiColor(bestDeck.siftedRoi)}
              />
              <StatCard
                label="Included Cards"
                value={`${bestDeck.cardsAboveThreshold}/${bestDeck.totalCardRows}`}
                accent={THEME.gold}
              />
            </div>
          </div>
        )}

        <div
          style={{
            ...glassPanel,
            padding: "16px",
            marginBottom: "18px",
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              gap: "14px",
              alignItems: "center",
              flexWrap: "wrap",
              marginBottom: "12px",
            }}
          >
            <div>
              <h2
                style={{
                  margin: "0 0 4px 0",
                  fontSize: "20px",
                  color: THEME.text,
                  fontWeight: 800,
                  letterSpacing: "-0.3px",
                }}
              >
                Data Control
              </h2>
              <p
                style={{
                  margin: 0,
                  color: THEME.textMuted,
                  fontSize: "13px",
                }}
              >
                Refresh the dashboard with a new TCGPlayer export.
              </p>
            </div>

            <div
              style={{
                display: "flex",
                gap: "10px",
                flexWrap: "wrap",
              }}
            >
              <button
                onClick={() => fileInputRef.current?.click()}
                style={{
                  background: `linear-gradient(135deg, ${THEME.accent} 0%, ${THEME.accentDark} 100%)`,
                  color: "#ffffff",
                  border: "none",
                  borderRadius: "12px",
                  padding: "10px 14px",
                  cursor: "pointer",
                  fontWeight: 800,
                  boxShadow: "0 10px 24px rgba(14, 165, 233, 0.28)",
                }}
              >
                Choose CSV
              </button>

              <button
                onClick={() => {
                  setUploadedPriceRows(null);
                  setPriceSource("Default site CSV");
                  setLastUpdated(
                    "Default CSV loaded (refresh page to reload server timestamp)"
                  );
                }}
                style={{
                  background:
                    "linear-gradient(180deg, rgba(30,41,59,0.8) 0%, rgba(15,23,42,0.92) 100%)",
                  color: THEME.textSoft,
                  border: `1px solid ${THEME.border}`,
                  borderRadius: "12px",
                  padding: "10px 14px",
                  cursor: "pointer",
                  fontWeight: 700,
                }}
              >
                Reset
              </button>
            </div>
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragOver(true);
            }}
            onDragLeave={() => setIsDragOver(false)}
            onDrop={async (e) => {
              e.preventDefault();
              setIsDragOver(false);
              const file = e.dataTransfer.files?.[0];
              await handlePriceFile(file);
            }}
            style={{
              border: isDragOver
                ? "2px dashed #22c55e"
                : `2px dashed ${THEME.borderStrong}`,
              background: isDragOver
                ? "linear-gradient(180deg, rgba(34,197,94,0.12) 0%, rgba(15,23,42,0.62) 100%)"
                : "linear-gradient(180deg, rgba(30,41,59,0.45) 0%, rgba(15,23,42,0.62) 100%)",
              borderRadius: "16px",
              padding: "16px",
              marginBottom: "12px",
              textAlign: "center",
              transition: "all 0.15s ease",
              boxShadow: isDragOver
                ? "0 0 0 1px rgba(34,197,94,0.15), 0 10px 28px rgba(34,197,94,0.12)"
                : "none",
            }}
          >
            <p
              style={{
                margin: "0 0 6px 0",
                fontWeight: 800,
                fontSize: "14px",
                color: THEME.text,
              }}
            >
              Drag and drop a fresh TCGPlayer CSV here
            </p>
            <p
              style={{
                margin: 0,
                color: THEME.textMuted,
                fontSize: "13px",
              }}
            >
              Current source: {priceSource}
            </p>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: "10px",
              marginBottom: "10px",
            }}
          >
            <div style={{ ...innerCard, padding: "10px 12px" }}>
              <span
                style={{
                  color: THEME.textMuted,
                  fontSize: "11px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                Last Updated
              </span>
              <div
                style={{
                  marginTop: "4px",
                  color: THEME.textSoft,
                  fontSize: "13px",
                  fontWeight: 700,
                }}
              >
                {lastUpdated}
              </div>
            </div>

            <div style={{ ...innerCard, padding: "10px 12px" }}>
              <span
                style={{
                  color: THEME.textMuted,
                  fontSize: "11px",
                  fontWeight: 700,
                  textTransform: "uppercase",
                  letterSpacing: "0.05em",
                }}
              >
                Quick Steps
              </span>
              <div
                style={{
                  marginTop: "4px",
                  color: THEME.textSoft,
                  fontSize: "13px",
                  lineHeight: 1.5,
                }}
              >
                {updateSteps[0]} {updateSteps[1]} {updateSteps[2]}
              </div>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".csv"
            style={{ display: "none" }}
            onChange={async (e) => {
              const file = e.target.files?.[0];
              await handlePriceFile(file);
            }}
          />
        </div>

        <div
          style={{
            ...glassPanel,
            padding: "24px",
            marginBottom: "18px",
          }}
        >
          <div style={{ marginBottom: "18px" }}>
            <h2
              style={{
                margin: "0 0 8px 0",
                fontSize: "26px",
                color: THEME.text,
                fontWeight: 800,
                letterSpacing: "-0.4px",
              }}
            >
              Deck Summary
            </h2>
            <p
              style={{
                margin: 0,
                color: THEME.textMuted,
                fontSize: "14px",
                lineHeight: 1.7,
              }}
            >
              Compare starter deck raw EV, sifted EV, profit, ROI, break-even,
              and top value drivers. Select any deck to open the detailed
              breakdown below.
            </p>
          </div>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))",
              gap: "18px",
            }}
          >
            {displayProducts.map((product) => {
                            const verdictStyles = getVerdictStyles(product.verdict);
              const breakRecommendationStyles = getBreakRecommendationStyles(
                product.breakRecommendation
              );
              const accent = getDeckAccent(product.id);
              const isSelected = selectedDeckId === product.id;
              const displayedTopCards =
                product.topSiftedCards.length > 0
                  ? product.topSiftedCards
                  : product.topCards;

              return (
                <div
                  key={product.id}
                  style={{
                    position: "relative",
                    overflow: "hidden",
                    background: isSelected
                      ? "linear-gradient(180deg, rgba(39,52,73,0.98) 0%, rgba(30,41,59,0.98) 100%)"
                      : "linear-gradient(180deg, rgba(30,41,59,0.94) 0%, rgba(15,23,42,0.96) 100%)",
                    border: isSelected
                      ? `1px solid ${accent}`
                      : `1px solid ${THEME.border}`,
                    borderRadius: "22px",
                    padding: "20px",
                    boxShadow: isSelected
                      ? `0 16px 34px ${accent}22, inset 0 1px 0 rgba(255,255,255,0.03)`
                      : "0 12px 28px rgba(0, 0, 0, 0.30), inset 0 1px 0 rgba(255,255,255,0.03)",
                    transition:
                      "transform 0.18s ease, box-shadow 0.18s ease, border 0.18s ease",
                    transform: isSelected ? "translateY(-2px)" : "translateY(0)",
                  }}
                  onMouseEnter={(e) => {
                    if (!isSelected) {
                      e.currentTarget.style.transform = "translateY(-4px)";
                      e.currentTarget.style.boxShadow =
                        "0 16px 34px rgba(0, 0, 0, 0.36), inset 0 1px 0 rgba(255,255,255,0.03)";
                    }
                  }}
                  onMouseLeave={(e) => {
                    if (!isSelected) {
                      e.currentTarget.style.transform = "translateY(0)";
                      e.currentTarget.style.boxShadow =
                        "0 12px 28px rgba(0, 0, 0, 0.30), inset 0 1px 0 rgba(255,255,255,0.03)";
                    }
                  }}
                >
                  <div
                    style={{
                      position: "absolute",
                      top: "-30px",
                      right: "-30px",
                      width: "120px",
                      height: "120px",
                      borderRadius: "999px",
                      background: `${accent}18`,
                      filter: "blur(18px)",
                      pointerEvents: "none",
                    }}
                  />

                  <div
                    style={{
                      height: "6px",
                      borderRadius: "999px",
                      background: accent,
                      marginBottom: "14px",
                      boxShadow: `0 0 18px ${accent}66`,
                    }}
                  />

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "flex-start",
                      gap: "12px",
                      marginBottom: "12px",
                    }}
                  >
                    <div>
                      <span
                        style={{
                          display: "inline-block",
                          marginBottom: "8px",
                          padding: "5px 10px",
                          borderRadius: "999px",
                          background: `${accent}18`,
                          color: accent,
                          border: `1px solid ${accent}40`,
                          fontSize: "12px",
                          fontWeight: 800,
                          letterSpacing: "0.04em",
                        }}
                      >
                        {product.id}
                      </span>
                      <h3
                        style={{
                          margin: 0,
                          fontSize: "22px",
                          color: THEME.text,
                          fontWeight: 800,
                          letterSpacing: "-0.3px",
                        }}
                      >
                        {product.name}
                      </h3>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "8px",
                        alignItems: "flex-end",
                      }}
                    >
                      <span
                        style={{
                          display: "inline-block",
                          padding: "6px 10px",
                          borderRadius: "999px",
                          fontWeight: 800,
                          fontSize: "12px",
                          whiteSpace: "nowrap",
                          letterSpacing: "0.03em",
                          ...breakRecommendationStyles,
                        }}
                      >
                        {product.breakRecommendation}
                      </span>

                      <span
                        style={{
                          display: "inline-block",
                          padding: "6px 10px",
                          borderRadius: "999px",
                          fontWeight: 800,
                          fontSize: "12px",
                          whiteSpace: "nowrap",
                          letterSpacing: "0.03em",
                          ...verdictStyles,
                        }}
                      >
                        {product.verdict}
                      </span>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                      gap: "10px",
                      marginBottom: "14px",
                    }}
                  >
                    <div style={innerCard}>
                      <p
                        style={{
                          margin: "0 0 6px 0",
                          fontSize: "12px",
                          color: THEME.textMuted,
                          textTransform: "uppercase",
                          letterSpacing: "0.04em",
                          fontWeight: 700,
                        }}
                      >
                        Buy Price
                      </p>
                      <input
                        type="number"
                        step="0.01"
                        value={buyPrices[product.id] ?? product.buyPrice}
                        onChange={(e) =>
                          setBuyPrices((prev) => ({
                            ...prev,
                            [product.id]: e.target.value,
                          }))
                        }
                        style={{
                          width: "100%",
                          boxSizing: "border-box",
                          padding: "10px 12px",
                          border: `1px solid ${THEME.borderStrong}`,
                          borderRadius: "10px",
                          background: "rgba(2,6,23,0.82)",
                          color: THEME.text,
                          fontWeight: 800,
                          outline: "none",
                          fontSize: "14px",
                        }}
                      />
                    </div>

                    <div style={innerCard}>
                      <p
                        style={{
                          margin: "0 0 6px 0",
                          fontSize: "12px",
                          color: THEME.textMuted,
                          textTransform: "uppercase",
                          letterSpacing: "0.04em",
                          fontWeight: 700,
                        }}
                      >
                        Raw EV
                      </p>
                      <p
                        style={{
                          margin: 0,
                          fontSize: "22px",
                          fontWeight: 800,
                          color: THEME.text,
                          letterSpacing: "-0.3px",
                        }}
                      >
                        {formatCurrency(product.totalEV)}
                      </p>
                    </div>

                    <div style={innerCard}>
                      <p
                        style={{
                          margin: "0 0 6px 0",
                          fontSize: "12px",
                          color: THEME.textMuted,
                          textTransform: "uppercase",
                          letterSpacing: "0.04em",
                          fontWeight: 700,
                        }}
                      >
                        Sifted EV
                      </p>
                      <p
                        style={{
                          margin: 0,
                          fontSize: "22px",
                          fontWeight: 800,
                          color: "#7dd3fc",
                          letterSpacing: "-0.3px",
                        }}
                      >
                        {formatCurrency(product.siftedEV)}
                      </p>
                    </div>

                    <div style={innerCard}>
                      <p
                        style={{
                          margin: "0 0 6px 0",
                          fontSize: "12px",
                          color: THEME.textMuted,
                          textTransform: "uppercase",
                          letterSpacing: "0.04em",
                          fontWeight: 700,
                        }}
                      >
                        Sifted ROI
                      </p>
                      <p
                        style={{
                          margin: 0,
                          fontSize: "24px",
                          fontWeight: 900,
                          color: getRoiColor(product.siftedRoi),
                          letterSpacing: "-0.4px",
                        }}
                      >
                        {product.siftedRoi.toFixed(1)}%
                      </p>
                    </div>
                  </div>

                  <div
                    style={{
                      display: "grid",
                      gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                      gap: "10px",
                    }}
                  >
                    <div style={innerCard}>
                      <p
                        style={{
                          margin: "0 0 6px 0",
                          fontSize: "12px",
                          color: THEME.textMuted,
                          textTransform: "uppercase",
                          letterSpacing: "0.04em",
                          fontWeight: 700,
                        }}
                      >
                        Sifted Profit
                      </p>
                      <p
                        style={{
                          margin: 0,
                          fontSize: "22px",
                          fontWeight: 800,
                          color: getProfitColor(product.siftedProfit),
                          letterSpacing: "-0.3px",
                        }}
                      >
                        {formatCurrency(product.siftedProfit)}
                      </p>
                    </div>

                    <div style={innerCard}>
                      <p
                        style={{
                          margin: "0 0 6px 0",
                          fontSize: "12px",
                          color: THEME.textMuted,
                          textTransform: "uppercase",
                          letterSpacing: "0.04em",
                          fontWeight: 700,
                        }}
                      >
                        Included Cards
                      </p>
                      <p
                        style={{
                          margin: 0,
                          fontSize: "22px",
                          fontWeight: 800,
                          color: THEME.text,
                          letterSpacing: "-0.3px",
                        }}
                      >
                        {product.cardsAboveThreshold}/{product.totalCardRows}
                      </p>
                    </div>

                    <div
                      style={{
                        ...innerCard,
                        gridColumn: "1 / -1",
                        border: breakRecommendationStyles.border,
                        background:
                          product.breakRecommendation === "Break for Singles"
                            ? "linear-gradient(180deg, rgba(34,197,94,0.16) 0%, rgba(15,23,42,0.82) 100%)"
                            : product.breakRecommendation === "Borderline"
                            ? "linear-gradient(180deg, rgba(245,158,11,0.16) 0%, rgba(15,23,42,0.82) 100%)"
                            : "linear-gradient(180deg, rgba(148,163,184,0.10) 0%, rgba(15,23,42,0.82) 100%)",
                      }}
                    >
                      <p
                        style={{
                          margin: "0 0 6px 0",
                          fontSize: "12px",
                          color: THEME.textMuted,
                          textTransform: "uppercase",
                          letterSpacing: "0.04em",
                          fontWeight: 700,
                        }}
                      >
                        Worth Breaking?
                      </p>
                      <p
                        style={{
                          margin: 0,
                          fontSize: "20px",
                          fontWeight: 900,
                          color: breakRecommendationStyles.color,
                          letterSpacing: "-0.3px",
                        }}
                      >
                        {product.breakRecommendation}
                      </p>
                    </div>
                  </div>

                  <div style={{ marginBottom: "14px", marginTop: "14px" }}>
                    <p
                      style={{
                        margin: "0 0 8px 0",
                        fontSize: "13px",
                        fontWeight: 800,
                        color: THEME.textSoft,
                        letterSpacing: "0.02em",
                      }}
                    >
                      Top Value Drivers
                    </p>
                    <div
                      style={{
                        display: "flex",
                        flexDirection: "column",
                        gap: "6px",
                      }}
                    >
                      {displayedTopCards.slice(0, 2).map((card) => (
                        <div
                          key={card.number}
                          style={{
                            background:
                              "linear-gradient(180deg, rgba(15,23,42,0.7) 0%, rgba(2,6,23,0.78) 100%)",
                            border: `1px solid ${THEME.border}`,
                            borderRadius: "12px",
                            padding: "9px 10px",
                            fontSize: "13px",
                            color: THEME.textSoft,
                            display: "flex",
                            justifyContent: "space-between",
                            gap: "10px",
                          }}
                        >
                          <span
                            style={{
                              overflow: "hidden",
                              textOverflow: "ellipsis",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {card.name}
                          </span>
                          <span
                            style={{
                              color: THEME.text,
                              fontWeight: 800,
                              whiteSpace: "nowrap",
                            }}
                          >
                            {formatCurrency(card.totalValue)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <button
                    onClick={() => {
                      setSelectedDeckId(product.id);

                      setTimeout(() => {
                        selectedDeckRef.current?.scrollIntoView({
                          behavior: "smooth",
                          block: "start",
                        });
                      }, 50);
                    }}
                    style={{
                      width: "100%",
                      background: isSelected
                        ? `linear-gradient(135deg, ${accent} 0%, ${THEME.accentDark} 100%)`
                        : "linear-gradient(180deg, rgba(30,41,59,0.82) 0%, rgba(15,23,42,0.92) 100%)",
                      color: "#ffffff",
                      border: isSelected
                        ? "none"
                        : `1px solid ${THEME.border}`,
                      borderRadius: "12px",
                      padding: "11px 14px",
                      cursor: "pointer",
                      fontWeight: 800,
                      letterSpacing: "0.01em",
                      boxShadow: isSelected
                        ? `0 10px 20px ${accent}33`
                        : "none",
                    }}
                  >
                    {isSelected ? "Viewing Details" : "View Details"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        {selectedDeck && (
          <div
            ref={selectedDeckRef}
            key={selectedDeck.id}
            style={{
              ...glassPanel,
              position: "relative",
              overflow: "hidden",
              background:
                "linear-gradient(180deg, rgba(15,23,42,0.96) 0%, rgba(2,6,23,0.96) 100%)",
              padding: "24px",
              marginBottom: "20px",
            }}
          >
            <div
              style={{
                position: "absolute",
                top: "-80px",
                right: "-40px",
                width: "180px",
                height: "180px",
                borderRadius: "999px",
                background: `${getDeckAccent(selectedDeck.id)}16`,
                filter: "blur(26px)",
                pointerEvents: "none",
              }}
            />

            <div
              style={{
                height: "8px",
                borderRadius: "999px",
                background: getDeckAccent(selectedDeck.id),
                marginBottom: "16px",
                boxShadow: `0 0 24px ${getDeckAccent(selectedDeck.id)}66`,
              }}
            />

            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                gap: "16px",
                alignItems: "flex-start",
                flexWrap: "wrap",
                marginBottom: "14px",
              }}
            >
              <div>
                <p
                  style={{
                    margin: "0 0 6px 0",
                    fontSize: "12px",
                    textTransform: "uppercase",
                    letterSpacing: "0.08em",
                    color: getDeckAccent(selectedDeck.id),
                    fontWeight: 800,
                  }}
                >
                  Detailed Breakdown
                </p>
                <h2
                  style={{
                    marginTop: 0,
                    marginBottom: 0,
                    fontSize: "28px",
                    fontWeight: 900,
                    color: THEME.text,
                    letterSpacing: "-0.5px",
                  }}
                >
                  {selectedDeck.id} - {selectedDeck.name}
                </h2>
              </div>

                            <div
                style={{
                  display: "flex",
                  gap: "10px",
                  alignItems: "center",
                  flexWrap: "wrap",
                }}
              >
                <button
                  onClick={downloadSelectedDeckCSV}
                  disabled={!selectedDeckDownloadRows.length}
                  style={{
                    background: `linear-gradient(135deg, ${getDeckAccent(
                      selectedDeck.id
                    )} 0%, ${THEME.accentDark} 100%)`,
                    color: "#ffffff",
                    border: "none",
                    borderRadius: "12px",
                    padding: "10px 14px",
                    cursor: selectedDeckDownloadRows.length
                      ? "pointer"
                      : "not-allowed",
                    fontWeight: 800,
                    boxShadow: `0 10px 20px ${getDeckAccent(
                      selectedDeck.id
                    )}33`,
                    opacity: selectedDeckDownloadRows.length ? 1 : 0.6,
                  }}
                >
                  Download Deck CSV
                </button>

                <div
                  style={{
                    ...getBreakRecommendationStyles(
                      selectedDeck.breakRecommendation
                    ),
                    borderRadius: "999px",
                    padding: "8px 12px",
                    fontWeight: 800,
                    fontSize: "12px",
                    letterSpacing: "0.03em",
                    textTransform: "uppercase",
                    whiteSpace: "nowrap",
                  }}
                >
                  {selectedDeck.breakRecommendation}
                </div>

                <div
                  style={{
                    ...getVerdictStyles(selectedDeck.verdict),
                    borderRadius: "999px",
                    padding: "8px 12px",
                    fontWeight: 800,
                    fontSize: "12px",
                    letterSpacing: "0.03em",
                    textTransform: "uppercase",
                    whiteSpace: "nowrap",
                  }}
                >
                  {selectedDeck.verdict}
                </div>
              </div>
            </div>

            <div
  style={{
    display: "grid",
    gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
    gap: "10px",
  }}
>
  <div style={innerCard}>
    <p
      style={{
        margin: "0 0 6px 0",
        fontSize: "12px",
        color: THEME.textMuted,
        textTransform: "uppercase",
        letterSpacing: "0.04em",
        fontWeight: 700,
      }}
    >
      Sifted Profit
    </p>
    <p
      style={{
        margin: 0,
        fontSize: "22px",
        fontWeight: 800,
        color: getProfitColor(selectedDeck.siftedProfit),
        letterSpacing: "-0.3px",
      }}
    >
      {formatCurrency(selectedDeck.siftedProfit)}
    </p>
  </div>

  <div style={innerCard}>
    <p
      style={{
        margin: "0 0 6px 0",
        fontSize: "12px",
        color: THEME.textMuted,
        textTransform: "uppercase",
        letterSpacing: "0.04em",
        fontWeight: 700,
      }}
    >
      Included Cards
    </p>
    <p
      style={{
        margin: 0,
        fontSize: "22px",
        fontWeight: 800,
        color: THEME.text,
        letterSpacing: "-0.3px",
      }}
    >
      {selectedDeck.cardsAboveThreshold}/{selectedDeck.totalCardRows}
    </p>
  </div>
</div>

<div
  style={{
    ...innerCard,
    marginTop: "10px",
    border: getBreakRecommendationStyles(
      selectedDeck.breakRecommendation
    ).border,
  }}
>
  <p
    style={{
      margin: "0 0 6px 0",
      fontSize: "12px",
      color: THEME.textMuted,
      textTransform: "uppercase",
      letterSpacing: "0.04em",
      fontWeight: 700,
    }}
  >
    Worth Breaking?
  </p>
  <p
    style={{
      margin: 0,
      fontSize: "20px",
      fontWeight: 900,
      color: getBreakRecommendationStyles(
        selectedDeck.breakRecommendation
      ).color,
      letterSpacing: "-0.3px",
    }}
  >
    {selectedDeck.breakRecommendation}
  </p>
</div>                  

            <div
              style={{
                ...innerCard,
                padding: "16px",
                marginBottom: "16px",
              }}
            >
              <h3
                style={{
                  marginTop: 0,
                  marginBottom: "8px",
                  fontSize: "18px",
                  color: THEME.text,
                  fontWeight: 800,
                }}
              >
                Sifted EV Summary
              </h3>

              <p
                style={{
                  margin: "0 0 14px 0",
                  color: THEME.textMuted,
                  fontSize: "13px",
                  lineHeight: 1.6,
                }}
              >
                Threshold: <strong style={{ color: THEME.text }}>{getThresholdLabel(siftThreshold)}</strong>
              </p>

              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
                  gap: "10px",
                }}
              >
                <div style={{ ...innerCard, padding: "12px" }}>
                  <div
                    style={{
                      color: THEME.textMuted,
                      fontSize: "11px",
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                      fontWeight: 700,
                      marginBottom: "4px",
                    }}
                  >
                    Raw EV
                  </div>
                  <div
                    style={{
                      color: THEME.text,
                      fontSize: "18px",
                      fontWeight: 800,
                    }}
                  >
                    {formatCurrency(selectedDeck.totalEV)}
                  </div>
                </div>

                <div style={{ ...innerCard, padding: "12px" }}>
                  <div
                    style={{
                      color: THEME.textMuted,
                      fontSize: "11px",
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                      fontWeight: 700,
                      marginBottom: "4px",
                    }}
                  >
                    Sifted EV
                  </div>
                  <div
                    style={{
                      color: "#7dd3fc",
                      fontSize: "18px",
                      fontWeight: 800,
                    }}
                  >
                    {formatCurrency(selectedDeck.siftedEV)}
                  </div>
                </div>

                <div style={{ ...innerCard, padding: "12px" }}>
                  <div
                    style={{
                      color: THEME.textMuted,
                      fontSize: "11px",
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                      fontWeight: 700,
                      marginBottom: "4px",
                    }}
                  >
                    Sifted Break-even
                  </div>
                  <div
                    style={{
                      color: THEME.text,
                      fontSize: "18px",
                      fontWeight: 800,
                    }}
                  >
                    {formatCurrency(selectedDeck.siftedBreakEvenPrice)}
                  </div>
                </div>

                <div style={{ ...innerCard, padding: "12px" }}>
                  <div
                    style={{
                      color: THEME.textMuted,
                      fontSize: "11px",
                      textTransform: "uppercase",
                      letterSpacing: "0.05em",
                      fontWeight: 700,
                      marginBottom: "4px",
                    }}
                  >
                    Included Cards
                  </div>
                  <div
                    style={{
                      color: THEME.text,
                      fontSize: "18px",
                      fontWeight: 800,
                    }}
                  >
                    {selectedDeck.cardsAboveThreshold}/{selectedDeck.totalCardRows}
                  </div>
                </div>
              </div>
            </div>

            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr",
                gap: "16px",
                alignItems: "start",
              }}
            >
              <div
                style={{
                  ...innerCard,
                  padding: "16px",
                }}
              >
                <h3
                  style={{
                    marginTop: 0,
                    marginBottom: "10px",
                    fontSize: "18px",
                    color: THEME.text,
                    fontWeight: 800,
                  }}
                >
                  Top Value Drivers
                </h3>

                <div style={{ display: "flex", flexDirection: "column", gap: "8px" }}>
                  {(selectedDeck.topSiftedCards.length
                    ? selectedDeck.topSiftedCards
                    : selectedDeck.topCards
                  ).map((card, index) => (
                    <div
                      key={card.number}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "auto 1fr auto",
                        gap: "10px",
                        alignItems: "center",
                        background:
                          "linear-gradient(180deg, rgba(15,23,42,0.68) 0%, rgba(2,6,23,0.72) 100%)",
                        border: `1px solid ${THEME.border}`,
                        borderRadius: "12px",
                        padding: "10px 12px",
                      }}
                    >
                      <div
                        style={{
                          width: "28px",
                          height: "28px",
                          borderRadius: "999px",
                          background: `${getDeckAccent(selectedDeck.id)}22`,
                          color: getDeckAccent(selectedDeck.id),
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "12px",
                          fontWeight: 900,
                          border: `1px solid ${getDeckAccent(selectedDeck.id)}33`,
                        }}
                      >
                        {index + 1}
                      </div>

                      <div style={{ minWidth: 0 }}>
                        <div
                          style={{
                            color: THEME.textSoft,
                            fontSize: "13px",
                            fontWeight: 700,
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                            whiteSpace: "nowrap",
                          }}
                        >
                          {card.name}
                        </div>
                        <div
                          style={{
                            color: THEME.textMuted,
                            fontSize: "12px",
                            marginTop: "2px",
                          }}
                        >
                          {card.number} • Qty {card.qty}
                        </div>
                      </div>

                      <div
                        style={{
                          color: THEME.text,
                          fontWeight: 800,
                          fontSize: "13px",
                          whiteSpace: "nowrap",
                        }}
                      >
                        {formatCurrency(card.totalValue)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div
                style={{
                  ...innerCard,
                  padding: "16px",
                  overflowX: "auto",
                }}
              >
                <h3
                  style={{
                    marginTop: 0,
                    marginBottom: "12px",
                    fontSize: "18px",
                    color: THEME.text,
                    fontWeight: 800,
                  }}
                >
                  All Cards
                </h3>

                <table
                  style={{
                    width: "100%",
                    borderCollapse: "separate",
                    borderSpacing: 0,
                    minWidth: "760px",
                    overflow: "hidden",
                    borderRadius: "16px",
                  }}
                >
                  <thead>
                    <tr>
                      <th
                        style={{
                          textAlign: "left",
                          borderBottom: `1px solid ${THEME.borderStrong}`,
                          padding: "12px 12px",
                          background: "rgba(2,6,23,0.92)",
                          color: THEME.text,
                          fontSize: "12px",
                          textTransform: "uppercase",
                          letterSpacing: "0.05em",
                        }}
                      >
                        Card
                      </th>
                      <th
                        style={{
                          textAlign: "left",
                          borderBottom: `1px solid ${THEME.borderStrong}`,
                          padding: "12px 12px",
                          background: "rgba(2,6,23,0.92)",
                          color: THEME.text,
                          fontSize: "12px",
                          textTransform: "uppercase",
                          letterSpacing: "0.05em",
                          width: "90px",
                        }}
                      >
                        Qty
                      </th>
                      <th
                        style={{
                          textAlign: "left",
                          borderBottom: `1px solid ${THEME.borderStrong}`,
                          padding: "12px 12px",
                          background: "rgba(2,6,23,0.92)",
                          color: THEME.text,
                          fontSize: "12px",
                          textTransform: "uppercase",
                          letterSpacing: "0.05em",
                          width: "120px",
                        }}
                      >
                        Market
                      </th>
                      <th
                        style={{
                          textAlign: "left",
                          borderBottom: `1px solid ${THEME.borderStrong}`,
                          padding: "12px 12px",
                          background: "rgba(2,6,23,0.92)",
                          color: THEME.text,
                          fontSize: "12px",
                          textTransform: "uppercase",
                          letterSpacing: "0.05em",
                          width: "120px",
                        }}
                      >
                        Value
                      </th>
                      <th
                        style={{
                          textAlign: "left",
                          borderBottom: `1px solid ${THEME.borderStrong}`,
                          padding: "12px 12px",
                          background: "rgba(2,6,23,0.92)",
                          color: THEME.text,
                          fontSize: "12px",
                          textTransform: "uppercase",
                          letterSpacing: "0.05em",
                          width: "130px",
                        }}
                      >
                        Sifted
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedDeck?.cards?.length > 0 &&
                      selectedDeck.cards.map((card, index) => (
                        <tr
                          key={card.number}
                          style={{
                            background:
                              index % 2 === 0
                                ? "rgba(30,41,59,0.42)"
                                : "rgba(15,23,42,0.42)",
                            opacity: card.includedInSift ? 1 : 0.52,
                          }}
                        >
                          <td
                            style={{
                              borderBottom: `1px solid ${THEME.border}`,
                              padding: "12px 12px",
                              color: THEME.textSoft,
                              verticalAlign: "top",
                            }}
                          >
                            <div style={{ fontWeight: 700 }}>{card.name}</div>
                            <div
                              style={{
                                color: THEME.textMuted,
                                fontSize: "12px",
                                marginTop: "4px",
                              }}
                            >
                              {card.number}
                            </div>
                          </td>
                          <td
                            style={{
                              borderBottom: `1px solid ${THEME.border}`,
                              padding: "12px 12px",
                              color: THEME.textSoft,
                            }}
                          >
                            {card.qty}
                          </td>
                          <td
                            style={{
                              borderBottom: `1px solid ${THEME.border}`,
                              padding: "12px 12px",
                              color: THEME.textSoft,
                              fontWeight: 700,
                              whiteSpace: "nowrap",
                            }}
                          >
                            {formatCurrency(card.market)}
                          </td>
                          <td
                            style={{
                              borderBottom: `1px solid ${THEME.border}`,
                              padding: "12px 12px",
                              fontWeight: 800,
                              color: THEME.text,
                              whiteSpace: "nowrap",
                            }}
                          >
                            {formatCurrency(card.totalValue)}
                          </td>
                          <td
                            style={{
                              borderBottom: `1px solid ${THEME.border}`,
                              padding: "12px 12px",
                            }}
                          >
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                padding: "5px 9px",
                                borderRadius: "999px",
                                fontSize: "12px",
                                fontWeight: 800,
                                background: card.includedInSift
                                  ? "rgba(34, 197, 94, 0.14)"
                                  : "rgba(148, 163, 184, 0.12)",
                                color: card.includedInSift
                                  ? "#4ade80"
                                  : THEME.textMuted,
                                border: card.includedInSift
                                  ? "1px solid rgba(34, 197, 94, 0.26)"
                                  : `1px solid ${THEME.border}`,
                              }}
                            >
                              {card.includedInSift ? "Included" : "Filtered Out"}
                            </span>
                          </td>
                        </tr>
                      ))}
                                    </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        <div
          style={{
            marginTop: "48px",
            padding: "20px",
            borderRadius: "16px",
            background:
              "linear-gradient(180deg, rgba(15,23,42,0.6) 0%, rgba(2,6,23,0.7) 100%)",
            border: `1px solid ${THEME.border}`,
            maxWidth: "100%",
          }}
        >
          <p
            style={{
              fontSize: "14px",
              fontWeight: 700,
              margin: "0 0 6px 0",
              color: THEME.text,
            }}
          >
            🚧 Beta Feedback
          </p>

          <p
            style={{
              fontSize: "13px",
              color: THEME.textSoft,
              margin: "0 0 14px 0",
              lineHeight: "1.5",
            }}
          >
            This tool is currently in beta. If you notice anything incorrect,
            confusing, or have ideas for improvements, I’d really appreciate your
            feedback.
          </p>

          <a
            href="https://forms.gle/2P9hPniZNDErJBue7"
            target="_blank"
            rel="noreferrer"
            style={{
              display: "inline-block",
              background: "linear-gradient(135deg, #38bdf8, #6366f1)",
              color: "#fff",
              fontSize: "13px",
              fontWeight: 700,
              padding: "10px 14px",
              borderRadius: "10px",
              textDecoration: "none",
            }}
          >
            Submit Feedback
          </a>
        </div>
      </div>
    </div>
  );
}  