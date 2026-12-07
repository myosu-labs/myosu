package myosu.snapshot

import org.springframework.batch.core.Job
import org.springframework.batch.core.job.builder.JobBuilder
import org.springframework.batch.core.repository.JobRepository
import org.springframework.batch.core.step.builder.StepBuilder
import org.springframework.batch.repeat.RepeatStatus
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.transaction.PlatformTransactionManager
import java.time.LocalTime

@Configuration
class DailySnapshotJobConfig(
    private val jobs: JobRepository,
    private val tx: PlatformTransactionManager,
    private val runs: SnapshotRun,
) {
    @Bean
    fun dailySnapshotJob(): Job =
        JobBuilder("dailySnapshot", jobs)
            .start(
                StepBuilder("runSnapshot", jobs)
                    .tasklet({ contribution, _ ->
                        val asOf =
                            contribution.stepExecution.jobParameters.getLocalDate("asOf")
                                ?: error("asOf가 없습니다.")
                        val minute =
                            contribution.stepExecution.jobParameters.getLong("minuteOfDay")
                                ?: error("minuteOfDay가 없습니다.")
                        val now = LocalTime.ofSecondOfDay(minute * 60)
                        runs.execute(asOf, now) { _, _, _ -> null }
                        RepeatStatus.FINISHED
                    }, tx)
                    .build(),
            ).build()
}
