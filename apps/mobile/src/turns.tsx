import { View } from "react-native";
import { Turn } from "./screener";
import { readStockLists } from "./specs";
import { StockListCard } from "./StockList";
import { css, px } from "./theme";
import { T } from "./ui";

export function TurnList({ turns }: { turns: Turn[] }) {
  if (turns.length === 0) return null;
  return (
    <View style={{ gap: px("--space-4"), marginTop: px("--space-4") }}>
      {turns.map((turn) => (
        <View key={turn.localId} style={{ gap: px("--space-2") }}>
          <T size={px("--font-size-body-md")} weight={600}>
            {turn.userText}
          </T>
          {turn.status === "pending" ? (
            <T size={px("--font-size-body-md")} weight={400} color={css["--text-secondary"]}>
              답을 만들고 있어요
            </T>
          ) : null}
          {turn.status === "failed" ? (
            <T size={px("--font-size-body-md")} weight={500} color={css["--feedback-error"]}>
              {turn.error || "답을 만들지 못했습니다."}
            </T>
          ) : null}
          {turn.status === "completed" ? (
            <View style={{ gap: px("--space-3") }}>
              <T size={px("--font-size-body-md")} weight={400} color={css["--text-primary"]}>
                {turn.assistantText || "조건에 맞는 종목을 고르지 못했습니다."}
              </T>
              {readStockLists(turn.components).map((ids) => (
                <StockListCard key={ids.join(",")} stockIds={ids} />
              ))}
            </View>
          ) : null}
        </View>
      ))}
    </View>
  );
}
