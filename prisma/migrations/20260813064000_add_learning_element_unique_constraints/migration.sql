-- CreateIndex
CREATE UNIQUE INDEX "CurriculumTransaction_topicId_studentId_key" ON "CurriculumTransaction"("topicId", "studentId");

-- CreateIndex
CREATE UNIQUE INDEX "RememberingRecreating_topicId_studentId_key" ON "RememberingRecreating"("topicId", "studentId");

-- CreateIndex
CREATE UNIQUE INDEX "GuidedPractice_topicId_studentId_key" ON "GuidedPractice"("topicId", "studentId");

-- CreateIndex
CREATE UNIQUE INDEX "EvaluationMark_evaluationId_studentId_key" ON "EvaluationMark"("evaluationId", "studentId");

-- CreateIndex
CREATE UNIQUE INDEX "RemedialAction_topicId_studentId_key" ON "RemedialAction"("topicId", "studentId");
