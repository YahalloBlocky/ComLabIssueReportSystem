package edu.cvsu.labissues.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

/** A new issue report. The reporter must choose the laboratory and the computer. */
public record CreateIssueRequest(
        @NotNull(message = "Choose a laboratory.") Integer laboratoryId,
        @NotNull(message = "Choose a computer.") Integer computerId,
        @NotNull(message = "Choose a category.") Integer categoryId,

        @NotBlank(message = "Describe the problem.")
        @Size(min = 10, max = 2000, message = "Use 10 to 2000 characters.")
        String description) {
}
