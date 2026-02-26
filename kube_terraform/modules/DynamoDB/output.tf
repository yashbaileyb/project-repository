# Outputs for DynamoDB module

output "dynamodb_table_name" {
  description = "The name of the DynamoDB table"
  value       = aws_dynamodb_table.todos_table.name
}

output "dynamodb_table_arn" {
  description = "The ARN of the DynamoDB table"
  value       = aws_dynamodb_table.todos_table.arn
}

output "dynamodb_stream_arn" {
  description = "The ARN of the DynamoDB stream"
  value       = aws_dynamodb_table.todos_table.stream_arn
}

output "dynamodb_access_role_arn" {
  description = "The ARN of the IAM role for DynamoDB access"
  value       = aws_iam_role.dynamodb_access_role.arn
}

output "dynamodb_access_role_name" {
  description = "The name of the IAM role for DynamoDB access"
  value       = aws_iam_role.dynamodb_access_role.name
}

output "dynamodb_table_id" {
  description = "The ID of the DynamoDB table"
  value       = aws_dynamodb_table.todos_table.id
}
