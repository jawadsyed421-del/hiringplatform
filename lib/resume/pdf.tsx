import { Document, Page, renderToBuffer, StyleSheet, Text, View } from "@react-pdf/renderer";
import type { Resume } from "../tailor";

const s = StyleSheet.create({
  page: { padding: 48, fontSize: 11, fontFamily: "Helvetica", lineHeight: 1.35, color: "#15212C" },
  name: { fontSize: 18, fontFamily: "Helvetica-Bold", lineHeight: 1.2, marginBottom: 4 },
  head: { fontSize: 12, fontFamily: "Helvetica-Bold", marginTop: 12, marginBottom: 4 },
  bold: { fontFamily: "Helvetica-Bold" },
  bullet: { flexDirection: "row", marginTop: 2 },
});

export const resumePdf = (r: Resume) => renderToBuffer(
  <Document title={`${r.name} resume`}>
    <Page size="LETTER" style={s.page}>
      <Text style={s.name}>{r.name}</Text>
      <Text>{[r.email, r.phone, r.location].filter(Boolean).join("  |  ")}</Text>
      {r.summary.text ? (<><Text style={s.head}>Summary</Text><Text>{r.summary.text}</Text></>) : null}
      <Text style={s.head}>Skills</Text>
      <Text>{r.skills.join(", ")}</Text>
      <Text style={s.head}>Experience</Text>
      {r.experience.map((e) => (
        <View key={e.id} style={{ marginBottom: 6 }}>
          <Text style={s.bold}>{[e.title, e.employer].filter(Boolean).join(", ")}</Text>
          <Text>{e.dates}</Text>
          {e.bullets.map((b, i) => (<View key={i} style={s.bullet}><Text style={{ width: 12 }}>•</Text><Text style={{ flex: 1 }}>{b.text}</Text></View>))}
        </View>
      ))}
      {r.education.length ? (<><Text style={s.head}>Education</Text>{r.education.map((x) => <Text key={x}>{x}</Text>)}</>) : null}
      {r.certifications.length ? (<><Text style={s.head}>Certifications</Text>{r.certifications.map((x) => <Text key={x}>{x}</Text>)}</>) : null}
    </Page>
  </Document>,
);
