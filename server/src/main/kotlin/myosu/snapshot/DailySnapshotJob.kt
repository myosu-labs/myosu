package myosu.snapshot

import org.springframework.batch.core.Job
import org.springframework.batch.core.Step
import org.springframework.batch.core.job.builder.JobBuilder
import org.springframework.batch.core.repository.JobRepository
import org.springframework.batch.core.step.builder.StepBuilder
import org.springframework.batch.repeat.RepeatStatus
import org.springframework.context.annotation.Bean
import org.springframework.context.annotation.Configuration
import org.springframework.transaction.PlatformTransactionManager

@Configuration
class DailySnapshotJobConfig(
    private val jobs: JobRepository,
    private val tx: PlatformTransactionManager,
    private val pointer: PublishPointerStore,
) {
    @Bean
    fun dailySnapshotJob(): Job =
        JobBuilder("dailySnapshot", jobs)
            .start(recordStages())
            .next(publishStage())
            .build()

    private fun recordStages(): Step =
        StepBuilder("recordStages", jobs)
            .tasklet({ contribution, _ ->
                val asOf =
                    contribution.stepExecution.jobParameters.getLocalDate("asOf")
                        ?: error("asOf가 없습니다.")
                val version = pointer.begin(asOf)
                BatchSteps.required.forEach { step ->
                    pointer.mark(asOf, version, step, "succeeded", attempts = 1)
                }
                contribution.stepExecution.jobExecution.executionContext
                    .putInt("snapshotVersion", version)
                RepeatStatus.FINISHED
            }, tx)
            .build()

    private fun publishStage(): Step =
        StepBuilder("publishPointer", jobs)
            .tasklet({ contribution, _ ->
                val asOf =
                    contribution.stepExecution.jobParameters.getLocalDate("asOf")
                        ?: error("asOf가 없습니다.")
                val version =
                    contribution.stepExecution.jobExecution.executionContext
                        .getInt("snapshotVersion")
                pointer.publish(asOf, version)
                RepeatStatus.FINISHED
            }, tx)
            .build()
}
