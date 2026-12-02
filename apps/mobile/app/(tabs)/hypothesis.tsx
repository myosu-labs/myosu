import { useState } from "react";
import { View } from "react-native";
import { IconPlus } from "../../src/icons";
import { css, px } from "../../src/theme";
import { Button, IconButton, Phone, Segment, T, TabIsland } from "../../src/ui";

export default function HypothesisScreen() {
  const [filter, setFilter] = useState("all");
  const [note, setNote] = useState<string | null>(null);

  return (
    <Phone
      header={
        <View style={{ height: px("--phone-header-height"), paddingHorizontal: px("--phone-header-pad-x"), flexDirection: "row", alignItems: "center", gap: px("--space-2") }}>
          <Segment
            value={filter}
            onChange={setFilter}
            items={[
              { id: "all", label: "전체" },
              { id: "open", label: "관찰 중" },
              { id: "done", label: "결과" },
            ]}
          />
          <IconButton label="가설 기록" icon={<IconPlus />} onPress={() => setNote("가설 기록은 로드맵 3단계예요. 지금은 저장하지 않습니다.")} />
        </View>
      }
      dock={<TabIsland current="hypothesis" />}
    >
      <View style={{ paddingHorizontal: px("--phone-body-pad-x"), paddingTop: px("--space-10"), alignItems: "flex-start" }}>
        <T size={px("--font-size-title-md")} weight={600}>
          아직 기록한 가설이 없어요
        </T>
        <T size={px("--font-size-body-md")} weight={400} color={css["--text-secondary"]} style={{ marginTop: px("--space-3") }}>
          확인하고 싶은 흐름을 남겨 두면, 장 마감 후 데이터로 따라갑니다. 매수나 매도를 권하지는 않아요. 묘수 대화에서 저장할 수도 있습니다.
        </T>
        <View style={{ marginTop: px("--space-6") }}>
          <Button label="가설 기록하기" block={false} onPress={() => setNote("가설 기록은 로드맵 3단계예요. 지금은 저장하지 않습니다.")} />
        </View>
        {note ? (
          <T size={px("--font-size-body-sm")} weight={500} color={css["--text-tertiary"]} style={{ marginTop: px("--space-3") }}>
            {note}
          </T>
        ) : null}
      </View>
    </Phone>
  );
}
