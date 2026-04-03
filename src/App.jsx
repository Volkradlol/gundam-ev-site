export default function App() {
  const products = [
    {
      id: "ST01",
      name: "ST01 Heroic Beginnings",
      buyPrice: 11.99,
      cards: [
        { number: "ST01-001", name: "Sample Card A", qty: 4, market: 2.5 },
        { number: "ST01-002", name: "Sample Card B", qty: 2, market: 1.75 },
        { number: "ST01-010", name: "Sample Card C", qty: 1, market: 6.25 },
        { number: "ST01-015", name: "Sample Card D", qty: 3, market: 0.85 },
      ],
    },
    {
      id: "ST02",
      name: "ST02 Wings of Advance",
      buyPrice: 11.99,
      cards: [
        { number: "ST02-003", name: "Sample Card E", qty: 4, market: 3.2 },
        { number: "ST02-006", name: "Sample Card F", qty: 2, market: 4.15 },
        { number: "ST02-011", name: "Sample Card G", qty: 1, market: 5.75 },
        { number: "ST02-018", name: "Sample Card H", qty: 3, market: 0.65 },
      ],
    },
  ];

  const productWithStats = products.map((product) => {
    const detailedCards = product.cards.map((card) => ({
      ...card,
      totalValue: Number((card.qty * card.market).toFixed(2)),
    }));

    const totalEV = detailedCards.reduce((sum, card) => sum + card.totalValue, 0);
    const topCards = [...detailedCards]
      .sort((a, b) => b.totalValue - a.totalValue)
      .slice(0, 5);

    return {
      ...product,
      cards: detailedCards,
      totalEV: Number(totalEV.toFixed(2)),
      profit: Number((totalEV - product.buyPrice).toFixed(2)),
      roi: Number((((totalEV - product.buyPrice) / product.buyPrice) * 100).toFixed(1)),
      topCards,
    };
  });

  return (
    <div style={{ minHeight: "100vh", background: "#f8fafc", padding: "24px", fontFamily: "Arial, sans-serif" }}>
      <div style={{ maxWidth: "1100px", margin: "0 auto" }}>
        <h1>Gundam Card Game EV Tracker</h1>
        <p>MVP version for starter decks and sealed products.</p>

        {productWithStats.map((product) => (
          <div
            key={product.id}
            style={{
              background: "white",
              border: "1px solid #dbe1e8",
              borderRadius: "16px",
              padding: "20px",
              marginBottom: "20px",
            }}
          >
            <h2>{product.id} - {product.name}</h2>
            <p><strong>Buy Price:</strong> ${product.buyPrice.toFixed(2)}</p>
            <p><strong>Total EV:</strong> ${product.totalEV.toFixed(2)}</p>
            <p><strong>Profit:</strong> ${product.profit.toFixed(2)}</p>
            <p><strong>ROI:</strong> {product.roi}%</p>

            <h3>Top Value Drivers</h3>
            <ul>
              {product.topCards.map((card) => (
                <li key={card.number}>
                  {card.name} ({card.number}) - Qty {card.qty} - ${card.totalValue.toFixed(2)} total
                </li>
              ))}
            </ul>

            <h3>All Cards</h3>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr>
                  <th style={{ textAlign: "left", borderBottom: "1px solid #ccc", padding: "8px" }}>Card</th>
                  <th style={{ textAlign: "left", borderBottom: "1px solid #ccc", padding: "8px" }}>Qty</th>
                  <th style={{ textAlign: "left", borderBottom: "1px solid #ccc", padding: "8px" }}>Market</th>
                  <th style={{ textAlign: "left", borderBottom: "1px solid #ccc", padding: "8px" }}>Value</th>
                </tr>
              </thead>
              <tbody>
                {product.cards.map((card) => (
                  <tr key={card.number}>
                    <td style={{ borderBottom: "1px solid #eee", padding: "8px" }}>
                      {card.name} <br />
                      <small>{card.number}</small>
                    </td>
                    <td style={{ borderBottom: "1px solid #eee", padding: "8px" }}>{card.qty}</td>
                    <td style={{ borderBottom: "1px solid #eee", padding: "8px" }}>${card.market.toFixed(2)}</td>
                    <td style={{ borderBottom: "1px solid #eee", padding: "8px" }}>${card.totalValue.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </div>
  );
}