import { Document, Image, Link, Page, Path, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import { invoiceMoney, type InvoiceData } from "@/lib/invoice";

const INK = "#000000";
const LABEL = "#525252";
const PANEL = "#eef2ff";
const FOOT = "#f1f1f1";
const DUE = "#ff0000";

const s = StyleSheet.create({
  page: { paddingTop: 43.5, paddingHorizontal: 51, paddingBottom: 36, backgroundColor: "#ffffff", fontFamily: "Helvetica", fontSize: 12, color: INK, lineHeight: 1.16 },
  between: { flexDirection: "row", justifyContent: "space-between" },
  header: { flexDirection: "row", justifyContent: "space-between", minHeight: 160.9, paddingBottom: 12 },
  shop: { width: 285 },
  title: { fontSize: 24, fontWeight: 700, color: LABEL, marginTop: 13, marginBottom: 38 },
  shopName: { fontSize: 18, fontWeight: 700, color: LABEL, textTransform: "uppercase", marginBottom: 7 },
  shopLine: { color: LABEL },
  masthead: { width: 195 },
  logo: { width: 75, height: 75, borderRadius: 37.5, objectFit: "contain", alignSelf: "flex-end", marginRight: 37.5 },
  copy: { textAlign: "center", paddingLeft: 34, marginTop: 1, marginBottom: 14 },
  meta: { textAlign: "center", marginBottom: 6.4 },
  label: { color: LABEL },
  body: { flexDirection: "row", justifyContent: "space-between" },
  left: { width: 213, paddingTop: 12.5 },
  right: { width: 271.32 },
  field: { minHeight: 27.3 },
  qrBox: { marginTop: 25, marginLeft: 17.2, width: 187.5, alignItems: "center" },
  qrCaption: { color: INK, fontSize: 15, textDecoration: "underline", marginTop: 20 },
  panel: { backgroundColor: PANEL, paddingTop: 28, paddingBottom: 23, paddingHorizontal: 15, marginBottom: 3.75, minHeight: 142.4 },
  panelTitle: { fontSize: 12, fontWeight: 700, marginBottom: 14 },
  item: { fontSize: 10.5 },
  itemName: { fontSize: 10, fontWeight: 700, maxWidth: "72%", marginTop: 2.7 },
  sub: { color: LABEL, fontSize: 10.5, marginTop: 11 },
  charge: { color: LABEL, fontSize: 10.5, marginTop: 5 },
  delivery: { color: LABEL, fontSize: 9, marginTop: 8 },
  totalBox: { backgroundColor: PANEL, minHeight: 37.6, paddingTop: 14.5, paddingHorizontal: 15.75, marginBottom: 3.75, flexDirection: "row", justifyContent: "space-between" },
  totalLabel: { fontSize: 10.5, fontWeight: 700 },
  // A short invoice anchors its terms to the bottom. The block can flow if the order runs long.
  foot: { marginTop: "auto", backgroundColor: FOOT, paddingTop: 31, paddingBottom: 17, paddingHorizontal: 15 },
  spacer: { minHeight: 24 },
  thanks: { fontSize: 18, fontWeight: 700, color: LABEL, marginBottom: 19 },
  termsHeading: { marginBottom: 13.4 },
  bullet: { flexDirection: "row", marginLeft: 16.2 },
  bulletMark: { width: 4.6, height: 4.6, borderRadius: 2.3, marginTop: 4, marginRight: 9.2, backgroundColor: INK },
});

export interface QrPath {
  size: number;
  d: string;
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={s.field} wrap={false}>
      <Text><Text style={s.label}>{label}: </Text>{value}</Text>
    </View>
  );
}

export function InvoiceDocument({ data, qr }: { data: InvoiceData; qr: QrPath | null }) {
  const due = data.balance > 0;
  return (
    <Document title={`Invoice ${data.invoice_no}`} author={data.shop.name} creator="Darzi" producer="Darzi">
      <Page size="A4" style={s.page}>
        <View style={s.header} wrap={false}>
          <View style={s.shop}>
            <Text style={s.title}>Invoice</Text>
            <Text style={s.shopName}>{data.shop.name}</Text>
            {data.shop.address ? <Text style={s.shopLine}>{data.shop.address}</Text> : null}
            {data.shop.phone ? <Text style={s.shopLine}>{data.shop.phone}</Text> : null}
          </View>
          <View style={s.masthead}>
            <Image src={data.shop.logo} style={s.logo} />
            <Text style={s.copy}>Customer Copy</Text>
            <Text style={s.meta}><Text style={s.label}>Invoice Date:</Text> {data.invoice_date}</Text>
            <Text style={s.meta}><Text style={s.label}>Invoice Number:</Text> {data.invoice_no}</Text>
          </View>
        </View>

        <View style={s.body}>
          <View style={s.left}>
            <Field label="Customer Name" value={data.customer.name} />
            <Field label="Order Number" value={data.order_no} />
            <Field label="Order Received Date" value={data.received_date} />
            <Field label="Order Received Time" value={data.received_time} />
            {data.upi && qr && (
              <View style={s.qrBox} wrap={false}>
                <Svg width={187.5} height={187.5} viewBox={`0 0 ${qr.size} ${qr.size}`}>
                  <Path d={qr.d} fill="#000000" />
                </Svg>
                <Link style={s.qrCaption} src={data.upi.link}>Scan to pay with UPI</Link>
              </View>
            )}
          </View>

          <View style={s.right}>
            <View style={s.panel}>
              <Text style={s.panelTitle} minPresenceAhead={40}>Order Summary</Text>
              {data.items.map((item, i) => (
                <View key={i} style={[s.item, { marginTop: i === 0 ? 0 : 16 }]} wrap={false}>
                  <View style={s.between}>
                    <Text style={s.itemName}>{item.name}</Text>
                    <Text style={s.totalLabel}>{invoiceMoney(item.amount)}</Text>
                  </View>
                  <Text style={s.sub}>
                    {item.work_label} {item.qty} x {invoiceMoney(item.unit_price)} = {invoiceMoney(item.qty * item.unit_price)}
                  </Text>
                  {item.charges.map((c, j) => (
                    <Text key={j} style={s.charge}>{c.label}: {invoiceMoney(c.amount)}</Text>
                  ))}
                  <Text style={s.delivery}>Exp. Delivery Date: {item.delivery_date}</Text>
                </View>
              ))}
            </View>
            <View wrap={false}>
              <View style={s.totalBox}><Text style={s.totalLabel}>Total Amount</Text><Text style={s.totalLabel}>{invoiceMoney(data.total)}</Text></View>
              <View style={s.totalBox}><Text style={s.totalLabel}>{data.paid_label}</Text><Text style={s.totalLabel}>{invoiceMoney(data.paid)}</Text></View>
              <View style={s.totalBox}>
                <Text style={s.totalLabel}>Balance Due</Text>
                <Text style={[s.totalLabel, { color: due ? DUE : INK }]}>{invoiceMoney(data.balance)}</Text>
              </View>
            </View>
          </View>
        </View>

        <View style={s.spacer} />
        <View style={s.foot}>
          <Text style={s.thanks} minPresenceAhead={data.terms.length ? 34 : 0}>Thank you for your business</Text>
          {data.terms.length > 0 && (
            <>
              <Text style={s.termsHeading} minPresenceAhead={15}>Terms and conditions</Text>
              {data.terms.map((t, i) => (
                <View key={i} style={s.bullet} wrap={false}>
                  <View style={s.bulletMark} />
                  <Text style={{ flex: 1 }}>{t}</Text>
                </View>
              ))}
            </>
          )}
        </View>
      </Page>
    </Document>
  );
}
