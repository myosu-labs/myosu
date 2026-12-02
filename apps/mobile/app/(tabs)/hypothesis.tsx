import { View } from "react-native";
import { css, px } from "../../src/theme";
import { Empty, Phone, T, TabIsland } from "../../src/ui";

export default function HypothesisScreen() {
  return (
    <Phone dock={<TabIsland current="hypothesis" />}>
      <View style={{ paddingHorizontal: px("--phone-body-pad-x"), paddingTop: px("--space-8") }}>
        <T size={px("--section-title-size")} weight={700} color={css["--text-primary"]}>
          내 가설
        </T>
        <Empty title="아직 가설이 없어요" body="가설을 기록하고 매일 확인하는 흐름은 로드맵 3단계입니다." />
      </View>
    </Phone>
  );
}
