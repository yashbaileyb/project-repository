variable "REGION" {
  description = "AWS region for all resources"
  type        = string
  default     = "ap-south-1"
}

variable "PROJECT_NAME" {
  description = "Project name"
  type        = string
  default     = "ToDo-App"
}

variable "VPC_CIDR" {
  description = "VPC CIDR block"
  type        = string
  default     = "10.0.0.0/16"
}

variable "PUB_SUB1_CIDR" {
  description = "Public Subnet 1 CIDR"
  type        = string
  default     = "10.0.1.0/24"
}

variable "PUB_SUB2_CIDR" {
  description = "Public Subnet 2 CIDR"
  type        = string
  default     = "10.0.2.0/24"
}

variable "PRI_SUB3_CIDR" {
  description = "Private Subnet 3 CIDR"
  type        = string
  default     = "10.0.3.0/24"
}

variable "PRI_SUB4_CIDR" {
  description = "Private Subnet 4 CIDR"
  type        = string
  default     = "10.0.4.0/24"
}

variable "environment" {
  description = "Environment name (dev, staging, prod)"
  type        = string
  default     = "prod"
}