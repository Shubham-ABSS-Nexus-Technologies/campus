import React from "react";
import { StyleSheet, Text, View } from "react-native";
import Svg, { Rect } from "react-native-svg";

function buildDeterministicMatrix(seed: string): boolean[][] {
  const size = 9;
  let hash = 2166136261;
  for (let i = 0; i < seed.length; i++) {
    hash ^= seed.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const grid: boolean[][] = [];
  for (let r = 0; r < size; r++) {
    const row: boolean[] = [];
    for (let c = 0; c < size; c++) {
      // Corner finder anchors
      const inTopLeft = r < 3 && c < 3;
      const inTopRight = r < 3 && c >= size - 3;
      const inBottomLeft = r >= size - 3 && c < 3;
      if (inTopLeft || inTopRight || inBottomLeft) {
        row.push(true);
      } else {
        hash = Math.imul(hash ^ (r * 31 + c), 16777619);
        row.push((hash & 1) === 1);
      }
    }
    grid.push(row);
  }
  return grid;
}

export function DigitalIdCard({
  schoolName,
  holderName,
  roleLabel,
  codeLabel,
  subDetail,
  bloodGroup,
}: {
  schoolName: string;
  holderName: string;
  roleLabel: string;
  codeLabel: string;
  subDetail?: string;
  bloodGroup?: string | null;
}) {
  const matrix = buildDeterministicMatrix(`${schoolName}:${holderName}:${codeLabel}`);
  const cell = 7;

  return (
    <View style={styles.card}>
      <View style={styles.topStrip}>
        <Text style={styles.schoolTitle} numberOfLines={1}>
          {schoolName}
        </Text>
        <View style={styles.rolePill}>
          <Text style={styles.roleText}>{roleLabel}</Text>
        </View>
      </View>

      <View style={styles.body}>
        <View style={styles.infoCol}>
          <Text style={styles.holderName}>{holderName}</Text>
          <Text style={styles.codeText}>ID: {codeLabel}</Text>
          {subDetail ? <Text style={styles.subText}>{subDetail}</Text> : null}
          {bloodGroup ? (
            <Text style={styles.bloodText}>Blood Group: {bloodGroup}</Text>
          ) : null}
        </View>

        <View style={styles.qrBox}>
          <Svg width={matrix.length * cell} height={matrix.length * cell}>
            {matrix.map((row, rIdx) =>
              row.map((filled, cIdx) =>
                filled ? (
                  <Rect
                    key={`${rIdx}-${cIdx}`}
                    x={cIdx * cell}
                    y={rIdx * cell}
                    width={cell - 0.5}
                    height={cell - 0.5}
                    fill="#0f172a"
                    rx={1}
                  />
                ) : null
              )
            )}
          </Svg>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: "#1a1113",
    borderRadius: 18,
    padding: 16,
    gap: 14,
  },
  topStrip: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  schoolTitle: {
    flex: 1,
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "700",
  },
  rolePill: {
    backgroundColor: "#dc2626",
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 999,
  },
  roleText: {
    color: "#ffffff",
    fontSize: 10,
    fontWeight: "800",
  },
  body: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  infoCol: {
    flex: 1,
    gap: 4,
  },
  holderName: {
    color: "#ffffff",
    fontSize: 18,
    fontWeight: "800",
  },
  codeText: {
    color: "#fecaca",
    fontSize: 12,
    fontWeight: "600",
  },
  subText: {
    color: "#94a3b8",
    fontSize: 12,
  },
  bloodText: {
    color: "#fca5a5",
    fontSize: 11,
    fontWeight: "700",
  },
  qrBox: {
    backgroundColor: "#ffffff",
    padding: 8,
    borderRadius: 10,
  },
});
