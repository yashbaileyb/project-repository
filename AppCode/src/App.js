// App.js File with Backend API Integration
import React, { useState, useEffect } from "react";
import "bootstrap/dist/css/bootstrap.css";
import Container from "react-bootstrap/Container";
import Row from "react-bootstrap/Row";
import Col from "react-bootstrap/Col";
import Button from "react-bootstrap/Button";
import InputGroup from "react-bootstrap/InputGroup";
import FormControl from "react-bootstrap/FormControl";
import ListGroup from "react-bootstrap/ListGroup";

const API_BASE_URL = process.env.REACT_APP_API_URL || "http://localhost:5000/api";

function App() {
    const [userInput, setUserInput] = useState("");
    const [list, setList] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    // Fetch todos from DynamoDB via backend API
    useEffect(() => {
        fetchTodos();
    }, []);

    const fetchTodos = async () => {
        try {
            setLoading(true);
            const response = await fetch(`${API_BASE_URL}/todos`);
            if (!response.ok) throw new Error("Failed to fetch todos");
            const data = await response.json();
            setList(data || []);
            setError(null);
        } catch (err) {
            console.error("Error fetching todos:", err);
            setError("Failed to load todos. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    // Add item to DynamoDB via backend API
    const addItem = async () => {
        if (userInput.trim() === "") return;

        try {
            setLoading(true);
            const response = await fetch(`${API_BASE_URL}/todos`, {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ title: userInput }),
            });

            if (!response.ok) throw new Error("Failed to add todo");
            const newTodo = await response.json();
            setList([...list, newTodo]);
            setUserInput("");
            setError(null);
        } catch (err) {
            console.error("Error adding todo:", err);
            setError("Failed to add todo. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    // Delete item from DynamoDB via backend API
    const deleteItem = async (id) => {
        try {
            setLoading(true);
            const response = await fetch(`${API_BASE_URL}/todos/${id}`, {
                method: "DELETE",
            });

            if (!response.ok) throw new Error("Failed to delete todo");
            setList(list.filter((item) => item.id !== id));
            setError(null);
        } catch (err) {
            console.error("Error deleting todo:", err);
            setError("Failed to delete todo. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    // Edit item in DynamoDB via backend API
    const editItem = async (id, currentValue) => {
        const editedTodo = prompt("Edit the todo:", currentValue);
        if (editedTodo === null || editedTodo.trim() === "") return;

        try {
            setLoading(true);
            const response = await fetch(`${API_BASE_URL}/todos/${id}`, {
                method: "PUT",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ title: editedTodo }),
            });

            if (!response.ok) throw new Error("Failed to update todo");
            const updatedTodo = await response.json();
            setList(
                list.map((item) =>
                    item.id === id ? updatedTodo : item
                )
            );
            setError(null);
        } catch (err) {
            console.error("Error updating todo:", err);
            setError("Failed to update todo. Please try again.");
        } finally {
            setLoading(false);
        }
    };

    return (
        <Container>
            <Row
                style={{
                    display: "flex",
                    justifyContent: "center",
                    alignItems: "center",
                    fontSize: "3rem",
                    fontWeight: "bolder",
                    marginTop: "20px",
                }}
            >
                TODO LIST
            </Row>

            {error && (
                <Row>
                    <Col md={{ span: 5, offset: 4 }}>
                        <div className="alert alert-danger" role="alert">
                            {error}
                        </div>
                    </Col>
                </Row>
            )}

            <hr />
            <Row>
                <Col md={{ span: 5, offset: 4 }}>
                    <InputGroup className="mb-3">
                        <FormControl
                            placeholder="add item . . . "
                            size="lg"
                            value={userInput}
                            onChange={(e) => setUserInput(e.target.value)}
                            onKeyPress={(e) => {
                                if (e.key === "Enter") addItem();
                            }}
                            aria-label="add something"
                            aria-describedby="basic-addon2"
                            disabled={loading}
                        />
                        <InputGroup>
                            <Button
                                variant="dark"
                                className="mt-2"
                                onClick={addItem}
                                disabled={loading}
                            >
                                {loading ? "LOADING..." : "ADD"}
                            </Button>
                        </InputGroup>
                    </InputGroup>
                </Col>
            </Row>
            <Row>
                <Col md={{ span: 5, offset: 4 }}>
                    <ListGroup>
                        {list.length === 0 && !loading && (
                            <p style={{ textAlign: "center", marginTop: "20px" }}>
                                No todos yet. Add one to get started!
                            </p>
                        )}
                        {/* map over and print items */}
                        {list.map((item, index) => {
                            return (
                                <div key={item.id}>
                                    <ListGroup.Item
                                        variant="dark"
                                        action
                                        style={{
                                            display: "flex",
                                            justifyContent: "space-between",
                                        }}
                                    >
                                        {item.title || item.value}
                                        <span>
                                            <Button
                                                style={{ marginRight: "10px" }}
                                                variant="light"
                                                onClick={() =>
                                                    deleteItem(item.id)
                                                }
                                                disabled={loading}
                                            >
                                                Delete
                                            </Button>
                                            <Button
                                                variant="light"
                                                onClick={() =>
                                                    editItem(
                                                        item.id,
                                                        item.title || item.value
                                                    )
                                                }
                                                disabled={loading}
                                            >
                                                Edit
                                            </Button>
                                        </span>
                                    </ListGroup.Item>
                                </div>
                            );
                        })}
                    </ListGroup>
                </Col>
            </Row>
        </Container>
    );
}

export default App;
